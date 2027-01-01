import { useState } from "react";

import { CompanyDialogModal } from "@pages/employee/companies/companyOverview/components/CompanyDialogModal";
import ContactRolesOverview from "@/components/contacts/ContactRolesOverview";

import { useContactRoleCounts } from "@/hooks/useCrmQueries";
import { EVENT_KEYS } from "@constants/eventKeys";
import { useEventBus } from "@hooks/useEventBus";
import { apiErrorMessage } from "@utils/apiError";

const ContactsOverview = () => {
  const { data: roles, isError, error, refetch } = useContactRoleCounts();
  const [selectedRoleId, setSelectedRoleId] = useState<string>("");
  const [isContactsOpen, setIsContactsOpen] = useState<boolean>(false);

  useEventBus(EVENT_KEYS.clientContactUpdated, () => refetch());

  return (
    <>
      <ContactRolesOverview
        roles={roles}
        errorMessage={isError ? apiErrorMessage(error, "Check your connection and try again.") : undefined}
        onRetry={() => refetch()}
        onSelectRole={({ id }) => {
          setSelectedRoleId(id);
          setIsContactsOpen(true);
        }}
      />
      <CompanyDialogModal
        open={isContactsOpen}
        onClose={() => setIsContactsOpen(false)}
        contactByRolesId={selectedRoleId}
      />
    </>
  );
};

export default ContactsOverview;
