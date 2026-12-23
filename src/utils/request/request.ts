import type { AxiosError, AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import axios from 'axios';
import { useUserStore } from '@/store/modules/user/user';
import router from '@/router';
import { decrypt, decryptGcm } from '@/utils/crypto';

/**
 * 根据运行环境动态获取请求超时时间 (ms)
 * - 开发环境 (development): 1 分钟 (60000ms)
 * - 测试环境 (test): 45 秒 (45000ms)
 * - 正式环境 (production): 30 秒 (30000ms)
 */
export const getRequestTimeout = (): number => {
	if (import.meta.env.VITE_APP_REQUEST_TIMEOUT) {
		const parsed = Number(import.meta.env.VITE_APP_REQUEST_TIMEOUT);
		if (!Number.isNaN(parsed) && parsed > 0) {
			return parsed;
		}
	}
	const mode = import.meta.env.MODE || import.meta.env.VITE_MODE;
	if (mode === 'development') {
		return 60 * 1000;
	}
	if (mode === 'test') {
		return 45 * 1000;
	}
	return 30 * 1000;
};

const request = axios.create({
	timeout: getRequestTimeout(),
});

const requestFile = axios.create({
	timeout: getRequestTimeout(),
});

request.defaults.headers.post['Content-Type'] = 'application/json';

const REFRESH_URL = '/api/am-user/api/v1/user/refreshToken';
const AUTH_WHITE_LIST = ['/user/login', '/user/captcha', '/user/register', '/user/refreshToken'];

const isAuthWhiteListUrl = (url?: string): boolean => {
	if (!url) return false;
	return AUTH_WHITE_LIST.some((path) => url.includes(path));
};

type RetryableConfig = InternalAxiosRequestConfig & { _retry?: boolean };

let isRefreshing = false;
let pendingQueue: Array<{
	resolve: (token: string) => void;
	reject: (err: unknown) => void;
}> = [];

const flushPendingQueue = (newToken: string | null, err?: unknown) => {
	pendingQueue.forEach(({ resolve, reject }) => {
		if (newToken) {
			resolve(newToken);
		} else {
			reject(err);
		}
	});
	pendingQueue = [];
};

const redirectToLogin = (clearAuth = false) => {
	if (clearAuth) {
		const userStore = useUserStore();
		if (userStore.getToken || userStore.getRefreshToken) {
			userStore.resetState();
		}
	}
	if (router.currentRoute.value.name !== 'login') {
		void router.push({ name: 'login' });
	}
};

const refreshAccessToken = async (): Promise<string | null> => {
	const userStore = useUserStore();
	const currentRefreshToken = userStore.getRefreshToken;
	if (!currentRefreshToken) {
		return null;
	}
	try {
		const { code, data } = (await request.post(REFRESH_URL, {
			refreshToken: currentRefreshToken,
		})) as { code?: string | number; data?: { token?: string; refreshToken?: string } };
		if (String(code) === '200' && data?.token) {
			userStore.setToken(data.token);
			if (data.refreshToken) {
				userStore.setRefreshToken(data.refreshToken);
			}
			return data.token;
		}
		return null;
	} catch {
		return null;
	}
};

const tryRefreshAndRetry = async (
	instance: typeof request,
	config?: RetryableConfig,
	fallbackReject?: unknown,
): Promise<unknown> => {
	if (!config || config._retry || isAuthWhiteListUrl(config.url)) {
		redirectToLogin(true);
		return Promise.reject(fallbackReject);
	}
	config._retry = true;

	if (isRefreshing) {
		return new Promise((resolve, reject) => {
			pendingQueue.push({
				resolve: (newToken: string) => {
					config.headers.Authorization = newToken;
					resolve(instance(config));
				},
				reject,
			});
		});
	}

	isRefreshing = true;
	try {
		const newToken = await refreshAccessToken();
		if (newToken) {
			flushPendingQueue(newToken);
			config.headers.Authorization = newToken;
			return instance(config);
		}
		const queueErr =
			fallbackReject instanceof Error ? fallbackReject : new Error('Refresh token invalid');
		flushPendingQueue(null, queueErr);
		redirectToLogin(true);
		return Promise.reject(queueErr);
	} finally {
		isRefreshing = false;
	}
};

const createErrorHandler = (instance: typeof request) => {
	return async (error: AxiosError): Promise<unknown> => {
		let response: unknown = null;

		if (error.response) {
			const { status, headers } = error.response;
			if (status === 401) {
				return tryRefreshAndRetry(instance, error.config as RetryableConfig, error);
			}
			if (status === 403) {
				return Promise.reject(error);
			}

			const { data } = error.response as AxiosResponse;
			if (data) {
				const version = headers ? headers['x-crypto-version'] || headers['X-Crypto-Version'] : null;
				if (version === '2.0' && typeof data === 'string') {
					response = await decryptGcm(data);
				} else {
					response = decrypt(data as string);
				}
				console.log(`[API Error Decrypted] ${error.config?.url ?? ''}`, response);
			}
		}

		return Promise.reject(response);
	};
};

const requestHandler = (
	config: InternalAxiosRequestConfig,
): InternalAxiosRequestConfig | Promise<InternalAxiosRequestConfig> => {
	if (config.headers) {
		config.headers['X-Crypto-Version'] = '2.0';
	}
	const userStore = useUserStore();
	const token = userStore.getToken;

	if (token) {
		config.headers.Authorization = token;
	} else if (!isAuthWhiteListUrl(config.url)) {
		redirectToLogin();
	}

	return config;
};

const requestHandlerFile = (
	config: InternalAxiosRequestConfig,
): InternalAxiosRequestConfig | Promise<InternalAxiosRequestConfig> => {
	if (config.headers) {
		config.headers['X-Crypto-Version'] = '2.0';
	}
	const userStore = useUserStore();
	const token = userStore.getToken;

	if (token) {
		config.headers.Authorization = token;
	} else if (!isAuthWhiteListUrl(config.url)) {
		redirectToLogin();
	}

	return config;
};

const createResponseHandler = (instance: typeof request) => {
	return async (response: AxiosResponse<unknown>) => {
		const { data, headers } = response;
		const version = headers ? headers['x-crypto-version'] || headers['X-Crypto-Version'] : null;
		let resData: any;
		if (version === '2.0' && typeof data === 'string') {
			resData = await decryptGcm(data);
		} else {
			resData = decrypt(data as string);
		}
		console.log(`[API Decrypted] ${response.config?.url ?? ''}`, resData);

		if (String(resData?.code) === '401') {
			return tryRefreshAndRetry(instance, response.config as RetryableConfig, resData);
		}
		if (String(resData?.code) === '403') {
			return Promise.reject(new Error(resData?.message || '暂无操作权限！'));
		}

		return resData;
	};
};

request.interceptors.request.use(requestHandler, createErrorHandler(request));
request.interceptors.response.use(createResponseHandler(request), createErrorHandler(request));

requestFile.interceptors.request.use(requestHandlerFile, createErrorHandler(requestFile));
requestFile.interceptors.response.use(
	createResponseHandler(requestFile),
	createErrorHandler(requestFile),
);

export default request;
export { requestFile };
