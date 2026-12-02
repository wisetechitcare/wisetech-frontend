import Rules from "./views/information/Rules";
import Faqs from "./views/information/Faqs";
import { LEAVE_ATTENDANCE_KEY } from "@constants/configurations-key";

const Information = () => {
    return (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="md:col-span-7">
                <Rules />
            </div>
            <div className="md:col-span-5">
                <Faqs typeKey={LEAVE_ATTENDANCE_KEY} />
            </div>
        </div>
    );
}

export default Information;
