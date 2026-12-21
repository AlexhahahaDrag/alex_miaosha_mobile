import type { LoginResultData } from '@/views/login/config';
import request from '@/utils/request/request';
import type { ResponseBody } from '@/types/api';
import { baseService, getData } from '@/views/common/api';
import type { MenuInfoData } from '@/views/user/menuInfo/config';

const baseUrl = '/api/v1';

enum Api {
	login = '/user/login',
	logout = '/user/logout',
	refreshToken = '/user/refreshToken',
	menus = '/user/menus',
}

export interface LoginParams {
	isRememberMe?: boolean;
	username: string;
	password: string;
	type?: string;
}

function transParams(data: LoginParams): URLSearchParams {
	const params = new URLSearchParams();
	for (const item in data) {
		params.append(item, data[`${item}`]);
	}
	return params;
}

export function loginApi(params: LoginParams): Promise<ResponseBody<LoginResultData>> {
	return request.post(baseService.user + baseUrl + Api.login, transParams(params), {
		headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
	});
}

export function logoutApi(refreshToken?: string): Promise<ResponseBody<boolean>> {
	return request.post(baseService.user + baseUrl + Api.logout, null, {
		params: refreshToken ? { refreshToken } : undefined,
	});
}

export function refreshTokenApi(
	refreshToken: string,
): Promise<ResponseBody<{ token: string; refreshToken?: string }>> {
	return request.post(baseService.user + baseUrl + Api.refreshToken, { refreshToken });
}

export function getUserMenusApi(): Promise<ResponseBody<MenuInfoData[]>> {
	return getData(baseService.user + Api.menus);
}
