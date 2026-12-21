import type { Nullable } from '@/types/global';
import type { OrgInfoData } from '@/views/user/orgInfo/config';
import type { RoleInfoData } from '@/views/user/roleInfo/config';
import type { UserManagerData } from '@/views/user/userManager/config';
import type { MenuInfoData } from '@/views/user/menuInfo/config';

export interface UserState {
	id?: string;
	userInfo: Nullable<UserManagerData>;
	token?: string;
	refreshToken?: string;
	roleList: RoleInfoData[];
	sessionTimeout?: boolean;
	lastUpdateTime: number;
	menuInfo: MenuInfoData[] | null;
	hasMenu: boolean;
	orgInfo: OrgInfoData | null;
	roleInfo: RoleInfoData | null;
	/** 多角色 permissionList 去重并集，供按钮级鉴权 */
	permissionCodes: string[];
	superAdmin: boolean;
}
