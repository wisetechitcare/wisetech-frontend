import { useState, useEffect } from "react";
import { Alert, AlertDescription } from '@/ds/ui/alert';
import { TriangleAlert } from 'lucide-react';
import { useParams, useNavigate } from "react-router-dom";
import { useTabKeyRoute } from "@app/hooks/useTabRoute";
import { getClientContactById } from "@services/companies";
import { useEventBus } from "@hooks/useEventBus";
import ContactOverview from "./ContactOverview";
import ContactProject from "./ContactProject";
import ClientContactsForm from "./ClientContactsForm";
import ContactLeadReferenceTab from "./ContactLeadReferenceTab";
import ContactHeader from "./ContactHeader";
import CompanyReferences from "../../companies/components/CompanyReferences";
import ProjectMeetings from "@app/pages/employee/entity/detail/sections/ProjectMeetings";
import { UnderlineTabs } from "@app/modules/common/components/ui";
import { WtButton } from "@app/modules/common/components/ui/tw";
import { KTIcon } from "@metronic/helpers";
import AssignToProjectsDialog from "@app/modules/common/components/AssignToProjectsDialog";
import { canSection, canTab } from "@utils/can";
import { AuditDrawer } from "@/modules/audit/AuditDrawer";

type TabType = "overview" | "lead-reference" | "company-references" | "projects" | "meetings";

// The section whose records a tab shows: without Read on it the tab isn't there (nor by ?tab=).
const TAB_SECTION: Partial<Record<TabType, string>> = {
  "lead-reference": "crm.leads",
  "company-references": "crm.companies",
  projects: "projects",
  meetings: "calendar",
};

const CONTACT_TAB_KEYS: TabType[] = ["overview", "lead-reference", "company-references", "projects", "meetings"];

const ContactMainToggle = () => {
  const canWrite = canSection("crm.contacts", "write");
  const { contactId } = useParams<{ contactId: string }>();
  // console.log("idd", contactId);

  const navigate = useNavigate();
  // The tab is a path segment (/contacts/<id>/projects) — shareable, survives a refresh,
  // and survives the remount the header does at the mobile breakpoint. Old ?tab= links
  // are rewritten to the path form once. Tabs whose section this person can't read are not
  // in the list at all, so a hidden one falls back to Overview.
  const visibleTabKeys = CONTACT_TAB_KEYS.filter((k) => !TAB_SECTION[k] || canSection(TAB_SECTION[k]!));
  const { activeKey, setActiveKey } = useTabKeyRoute(undefined, visibleTabKeys);
  const activeTab = activeKey as TabType;
  const setActiveTab = (tab: TabType) => setActiveKey(tab);
  const [contact, setContact] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [show, setShow] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [projectsReloadKey, setProjectsReloadKey] = useState(0);

  const fetchCompanyDetails = async () => {
    if (!contactId) return;

    setIsLoading(true);
    try {
      const response = await getClientContactById(contactId);
      setContact(response?.data?.contact || null);
    } catch (error) {
      console.error("Failed to fetch company details", error);
      setContact(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCompanyDetails();
  }, [contactId]);
  useEventBus("companyCreated", () => fetchCompanyDetails());
  // The edit modal saves and emits this; without it the page (and the modal's
  // `initialData`) keeps showing the pre-save contact — a saved birth date /
  // anniversary looked like it never saved, and a cleared one came back.
  useEventBus("clientContactUpdated", () => fetchCompanyDetails());

  const handleBackClick = () => {
    navigate(-1);
  };

  // Audit is a tab in the bar but opens a drawer over the current tab, so it is not a route.
  const [auditOpen, setAuditOpen] = useState(false);
  const canAudit = canTab("crm.contacts", "audit");

  const tabs: Array<{ key: TabType; label: string; icon: string }> = [
    { key: "overview", label: "Overview", icon: "bi bi-person-lines-fill" },
    { key: "lead-reference", label: "Lead Reference", icon: "bi bi-signpost-split" },
    { key: "company-references", label: "Company References", icon: "bi bi-buildings" },
    { key: "projects", label: "Projects", icon: "bi bi-kanban" },
    { key: "meetings", label: "Meetings", icon: "bi bi-camera-video" },
    ...(canAudit ? [{ key: "audit", label: "Audit", icon: "bi bi-clock-history" }] : []),
  ].filter((t) => !TAB_SECTION[t.key as TabType] || canSection(TAB_SECTION[t.key as TabType]!)) as Array<{ key: TabType; label: string; icon: string }>;

  const renderTabContent = () => {
    if (!contactId) return null;

    switch (activeTab) {
      case "overview":
        return <ContactOverview contact={contact} />;
      case "lead-reference":
        return <ContactLeadReferenceTab referrals={contact?.referrals} />;
      case "company-references":
        // Companies this contact referred (it is the external referrer).
        return <CompanyReferences referredCompanies={contact?.companyReferences} />;
      case "projects":
        return <ContactProject contact={contact} reloadKey={projectsReloadKey} />;
      case "meetings":
        // Meetings where this contact is an external participant — with the same actions as
        // the calendar and the project tab, and new ones pre-inviting this contact.
        return <ProjectMeetings contact={{ id: contactId, fullName: contact?.fullName || "Contact", profilePhoto: contact?.profilePhoto }} />;
      default:
        return <ContactOverview contact={contact} />;
    }
  };

  if (isLoading) {
    return (
      <div
        className="d-flex justify-content-center align-items-center"
        style={{ minHeight: "400px" }}
      >
        <div className="spinner-border text-primary" role="status">
          <span className="visually-hidden">Loading...</span>
        </div>
      </div>
    );
  }

  if (!contact) {
    return (
      <div className="p-2 p-md-4">
        <Alert variant="warning">
          <TriangleAlert aria-hidden />
          <AlertDescription>Company not found or failed to load.</AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="p-2 p-md-4">
      <ContactHeader
        contact={contact}
        onBack={handleBackClick}
        onEdit={() => setShow(true)}
        onScheduleMeeting={() => setActiveTab("meetings")}
      />

      <div className="flex items-center gap-3 mb-[18px]">
        <div className="min-w-0 flex-1">
          <UnderlineTabs
            tabs={tabs}
            value={activeTab}
            onChange={(key) => ((key as string) === "audit" ? setAuditOpen(true) : setActiveTab(key))}
            ariaLabel="Contact sections"
            sx={{ mb: 0 }}
          />
        </div>
        {canWrite && canSection("projects", "write") && activeTab === "projects" && (
          <WtButton className="shrink-0" startIcon={<KTIcon iconName="plus" className="fs-4 text-white" />} onClick={() => setAssignOpen(true)}>
            Add to projects
          </WtButton>
        )}
      </div>
      <AssignToProjectsDialog
        open={assignOpen}
        onClose={() => setAssignOpen(false)}
        target={{ contactId: contact.id }}
        name={contact.fullName || "This contact"}
        onAssigned={() => setProjectsReloadKey((k) => k + 1)}
      />

      <div className="tab-content">{renderTabContent()}</div>

      {canAudit && (
        <AuditDrawer open={auditOpen} onClose={() => setAuditOpen(false)} type="CONTACT" id={contact.id} recordName={contact.fullName} record={contact as any} />
      )}

      {/* Contact Form */}
      <ClientContactsForm 
      show={show}
      onClose={() => setShow(false)}
      contactId={contact?.id}
      initialData={contact}
      key="edit"
      />
    </div>
  );
};

export default ContactMainToggle;
