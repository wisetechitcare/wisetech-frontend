import { Company } from "@models/companies";
import { useEffect, useState } from "react";
import { Link, Typography } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import NoteModal from "./NoteModal";
import { getClientBranchesByCompanyId } from "@services/lead";
import { getAllCompanyTypes } from "@services/companies";
import { canSection } from '@utils/can';
import { DetailCard, DetailRow, DetailMapLink } from "@app/modules/detail-page/DetailPageComponents";
import { CardGrid } from "@app/pages/employee/entity/detail/sections/SummarySection";
import { DASH } from "@app/pages/employee/entity/detail/entityViewModel";
import { Badge } from '@/ds/ui/badge';
import { AppIcon, WtButton } from "@app/modules/common/components/ui";

/** Valid, non-zero coordinates — a 0,0 pin is "never set", not the Gulf of Guinea. */
export const coordsOf = (lat: any, lng: any) => {
  const la = parseFloat(String(lat));
  const ln = parseFloat(String(lng));
  return !isNaN(la) && !isNaN(ln) && la !== 0 && ln !== 0 ? { lat: la, lng: ln } : null;
};

export const telLink = (v?: string | null) =>
  v ? <Link href={`tel:${v.replace(/[^\d+]/g, "")}`} underline="hover" color="inherit" sx={{ fontSize: "inherit" }}>{v}</Link> : DASH;

export const mailLink = (v?: string | null) =>
  v ? <Link href={`mailto:${v}`} underline="hover" sx={{ fontSize: "inherit" }}>{v}</Link> : DASH;

export const webLink = (v?: string | null) =>
  v ? <Link href={/^https?:\/\//i.test(v) ? v : `https://${v}`} target="_blank" rel="noopener noreferrer" underline="hover" sx={{ fontSize: "inherit" }}>{v}</Link> : DASH;

/** ACTIVE / CLOSED as the kit's status chip. */
export const companyStatusChip = (status?: string | null) =>
  status ? (
    <Badge variant={status === "ACTIVE" ? "success" : "danger"}>{status === "ACTIVE" ? "Active" : status === "CLOSED" ? "Inactive" : status}</Badge>
  ) : DASH;

/** Who referred this company: an employee, or an outside contact and/or their company. */
const referenceValue = (ref: any) => {
  if (ref.referenceType === "INTERNAL") {
    const u = ref.internalReferenceEmployee?.users;
    return [u?.firstName, u?.lastName].filter(Boolean).join(" ") || DASH;
  }
  const { externalReferenceContact: contact, referralCompany } = ref;
  if (!contact && !referralCompany) return DASH;
  return (
    <>
      {contact && <Link component={RouterLink} to={`/contacts/${contact.id}`} underline="hover" sx={{ fontSize: "inherit" }}>{contact.fullName}</Link>}
      {contact && referralCompany && " · "}
      {referralCompany && <Link component={RouterLink} to={`/companies/${referralCompany.id}`} underline="hover" sx={{ fontSize: "inherit" }}>{referralCompany.companyName}</Link>}
    </>
  );
};

interface OverviewProps {
  company: Company;
}

/** Company → Overview tab, on the same DetailCard kit as the lead / employee detail pages. */
const Overview = ({ company }: OverviewProps) => {
  const canWrite = canSection('crm.companies', 'write');
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [branches, setBranches] = useState<any[]>([]);
  const [companyTypes, setCompanyTypes] = useState<any[]>([]);

  useEffect(() => {
    Promise.all([getClientBranchesByCompanyId(company.id), getAllCompanyTypes()])
      .then(([b, t]: any[]) => {
        setBranches(b?.leadBranches || []);
        setCompanyTypes(t?.companyTypes || []);
      })
      .catch((error) => console.error("Failed to fetch branches", error));
  }, [company.id]);

  const coords = coordsOf(company.latitude, company.longitude);

  const references = company.references ?? [];

  return (
    <>
      <CardGrid>
        <DetailCard title="Company Info" subtitle="Status and classification" icon="bi bi-building" accentColor="primary">
          <DetailRow label="Status" value={companyStatusChip(company.status)} />
          <DetailRow label="Blacklisted" value={company.blacklisted ? <Badge variant='danger'>Yes</Badge> : "No"} />
          <DetailRow label="Company" value={company.companyName || DASH} />
          <DetailRow label="Company Type" value={companyTypes.find((t) => t.id === company.companyTypeId)?.name || DASH} />
          <DetailRow label="Branches" value={branches.length} />
          {/* Created / last edited live in the Audit drawer, with the rest of the record's history. */}
          <DetailRow label="Visibility" value={company.visibility || DASH} isLast />
        </DetailCard>

        <DetailCard title="Contact Information" subtitle="How to reach the company" icon="bi bi-telephone" accentColor="blue">
          <DetailRow label="Phone" value={telLink(company.phone)} />
          <DetailRow label="Phone 2" value={telLink(company.phone2)} />
          <DetailRow label="Email" value={mailLink(company.email)} />
          <DetailRow label="Fax" value={company.fax || DASH} />
          <DetailRow label="Website" value={webLink(company.website)} />
          {references.length === 0 && <DetailRow label="Reference" value={DASH} isLast />}
          {references.map((ref, i) => (
            <DetailRow
              key={ref.id}
              label={ref.referenceType === "INTERNAL" ? "Internal Reference" : "External Reference"}
              value={referenceValue(ref)}
              isLast={i === references.length - 1}
            />
          ))}
        </DetailCard>

        <DetailCard title="Address" subtitle="Registered location" icon="bi bi-geo-alt" accentColor="teal">
          <DetailRow label="Address" value={company.address || DASH} />
          <DetailRow label="Area" value={company.area || DASH} />
          <DetailRow label="City" value={company.city || DASH} />
          <DetailRow label="State" value={company.state || DASH} />
          <DetailRow label="Country" value={company.country || DASH} />
          <DetailRow label="Postal Code" value={company.zipCode || DASH} isLast={!coords} />
          {coords && <DetailRow label="Location" value={<DetailMapLink lat={coords.lat} lng={coords.lng} />} isLast />}
        </DetailCard>

        <DetailCard
          title="Notes"
          subtitle="Internal remarks"
          icon="bi bi-journal-text"
          accentColor="amber"
          actions={canWrite ? (
            <WtButton inverted size="small" onClick={() => setShowNoteModal(true)} startIcon={<AppIcon name="pencil" className="fs-6" />}>
              Edit notes
            </WtButton>
          ) : undefined}
        >
          <Typography sx={{ fontSize: 13.5, lineHeight: 1.6, whiteSpace: "pre-wrap", py: 1.5, color: company.note ? "text.primary" : "text.disabled" }}>
            {company.note || "No notes yet."}
          </Typography>
        </DetailCard>
      </CardGrid>

      <NoteModal show={showNoteModal} onClose={() => setShowNoteModal(false)} companyId={company.id} />
    </>
  );
};

export default Overview;
