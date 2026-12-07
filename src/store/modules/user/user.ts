import { defineStore } from 'pinia';
import { showFailToast } from 'vant';
import type { UserState } from './typing';
import type { MenuInfoData } from '@/views/user/menuInfo/config';
import { loginApi } from '@/views/login/api';
import type { LoginParams } from '@/views/login/api';
import { piniaPersistConfig } from '@/config/piniaPersist';
import { refreshRouter } from '@/router';
import { buildPermissionContext } from '@/utils/permission';
import { useThemeStore } from '@/store/modules/theme';

const createDefaultState = (): UserState => ({
	userInfo: null,
	token: '',
	refreshToken: '',
	roleList: [],
	sessionTimeout: false,
	lastUpdateTime: 0,
	menuInfo: null,
	hasMenu: false,
	orgInfo: null,
	roleInfo: null,
	permissionCodes: [],
	superAdmin: false,
});

export const useUserStore = defineStore('app-user', {
	state: (): UserState => createDefaultState(),

	getters: {
		getUserInfo(state): UserState['userInfo'] {
			return state.userInfo;
		},
		getToken(state): string {
			return state.token || '';
		},
		getRefreshToken(state): string {
			return state.refreshToken || '';
		},
		getMenuInfo(state): MenuInfoData[] | null {
			return state.menuInfo;
		},
		getSessionTimeout(state): boolean {
			return !!state.sessionTimeout;
		},
		getLastUpdateTime(state): number {
			return state.lastUpdateTime;
		},
		getRouteStatus(state): boolean {
			return state.hasMenu;
		},
		getRoleInfo(state): UserState['roleInfo'] {
			return state.roleInfo;
		},
		getOrgInfo(state): UserState['orgInfo'] {
			return state.orgInfo;
		},
		getPermissionCodes(state): string[] {
			return state.permissionCodes;
		},
		getSuperAdmin(state): boolean {
			return state.superAdmin;
		},
		getPermissionContext(state) {
			return {
				orgInfo: state.orgInfo,
				roleList: state.roleList,
				roleInfo: state.roleInfo,
				permissionCodes: state.permissionCodes,
				buttonPermissionCodes: state.permissionCodes,
				superAdmin: state.superAdmin,
			};
		},
	},
	actions: {
		setToken(info: string | undefined) {
			this.token = info || '';
		},
		setRefreshToken(info: string | undefined) {
			this.refreshToken = info || '';
		},
		setUserInfo(admin: UserState['userInfo']) {
			this.userInfo = admin;
			if (admin) {
				try {
					useThemeStore().syncUserTheme(
						admin as { id?: string | number; username?: string; gender?: string | number | null },
					);
				} catch {
					// 忽略 Pinia 未激活时的兜底场景
				}
			}
		},
		setMenuInfo(info: MenuInfoData[] | null | undefined) {
			this.menuInfo = info ?? null;
		},
		changeRouteStatus(state: boolean) {
			this.hasMenu = state;
		},
		setRoleInfo(roleInfo: UserState['roleInfo']) {
			this.roleInfo = roleInfo;
		},
		setOrgInfo(orgInfo: UserState['orgInfo']) {
			this.orgInfo = orgInfo;
		},
		setPermissionCodes(codes: string[] | undefined) {
			this.permissionCodes = codes || [];
		},
		setSuperAdmin(flag: boolean) {
			this.superAdmin = !!flag;
		},
		resetState() {
			Object.assign(this, createDefaultState());
			refreshRouter();
		},
		async login(
			params: LoginParams & {
				goHome?: boolean;
			},
		) {
			try {
				const { ...loginParams } = params;
				const data = await loginApi(loginParams);
				if (data?.code == '200' && data.data) {
					const { token, refreshToken, admin } = data.data;
					const permissionContext = buildPermissionContext(admin);
					this.setUserInfo(admin);
					this.setToken(token);
					this.setRefreshToken(refreshToken);
					// Menus loaded on enter via GET /user/menus (login slim)
					this.setMenuInfo(null);
					this.setRoleInfo(permissionContext.roleInfo || null);
					this.setOrgInfo(permissionContext.orgInfo || null);
					this.roleList = (permissionContext.roleList || []) as UserState['roleList'];
					this.setPermissionCodes(permissionContext.permissionCodes);
					this.setSuperAdmin(permissionContext.superAdmin);
					this.changeRouteStatus(false);
					refreshRouter();
					return admin;
				}

				showFailToast(data?.message || '登录失败！');
			} catch (error: unknown) {
				throw error;
			}
		},
	},
	persist: piniaPersistConfig('app-user', [
		'userInfo',
		'token',
		'refreshToken',
		'roleList',
		'menuInfo',
		'orgInfo',
		'roleInfo',
		'permissionCodes',
		'superAdmin',
	]),
});
