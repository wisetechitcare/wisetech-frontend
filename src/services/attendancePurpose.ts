import axios from "axios";
import { EMPLOYEE } from "@constants/api-endpoint";
import { PunchPurposeType } from "@constants/attendance";
import type { PunchPurposeOption } from "@models/employee";

const API_BASE_URL = import.meta.env.VITE_APP_WISE_TECH_BACKEND;

export interface PunchPurposePage {
    options: PunchPurposeOption[];
    hasMore: boolean;
}

/**
 * One page of the projects or leads the signed-in person may name as the purpose of a punch, narrowed by
 * what they typed. The server decides who the person is and what they work on; `signal` drops a request
 * a newer keystroke has made stale.
 */
export const searchPunchPurposeOptions = async (
    type: PunchPurposeType.PROJECT | PunchPurposeType.LEAD,
    q: string,
    signal?: AbortSignal,
): Promise<PunchPurposePage> => {
    const { data } = await axios.get(`${API_BASE_URL}/${EMPLOYEE.ATTENDANCE_PURPOSE_OPTIONS}`, {
        params: { type, ...(q.trim() ? { q: q.trim() } : {}) },
        signal,
    });
    return { options: data?.data?.options ?? [], hasMore: !!data?.data?.hasMore };
};
