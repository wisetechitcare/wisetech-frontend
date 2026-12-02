import Rules from "./views/Rules";
import Faqs from "./views/Faqs";

const EmployeeLoanInformation = () => {
  const fromAdmin = false;
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
      <div className="mb-3 md:col-span-7">
        <Rules fromAdmin={fromAdmin} />
      </div>
      <div className="mb-3 md:col-span-5">
        <Faqs fromAdmin={fromAdmin} />
      </div>
    </div>
  );
};

export default EmployeeLoanInformation;
