import axios from "axios";
import { CALENDAR } from "@constants/api-endpoint";

const API_BASE_URL = import.meta.env.VITE_APP_WISE_TECH_BACKEND;

export const fetchCalendarEvents = async (employeeId: string) => {
    try {
        const endpoint = `${API_BASE_URL}/${CALENDAR.GET_ALL_EMPLOYEE_EVENTS}?employeeId=${employeeId}`;
        const { data } = await axios.get(endpoint);
        return data;
    }
    catch (err) {
        throw err;
    }
}
