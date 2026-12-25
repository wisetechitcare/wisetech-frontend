import { useNavigate } from 'react-router-dom';
import { Building2 } from 'lucide-react';
import ModuleTabBar from '@app/modules/common/components/ModuleTabBar';
import { PageLink, PageTitle } from '@metronic/layout/core';
import { IOrgNode } from '@models/company';
import { useTabRoute } from '@app/hooks/useTabRoute';
import OrganizationsPage from './OrganizationsPage';

const breadcrumbs: Array<PageLink> = [
    { title: 'Company', path: '#', isSeparator: false, isActive: false },
    { title: '', path: '', isSeparator: true, isActive: false },
];

function OrganizationProfileMain() {
    const navigate = useNavigate();

    // Open a specific organization's profile as its own routed page.
    const handleOpenOrg = (org: IOrgNode) => navigate(`/company/organization-profile/${org.id}`);

    const tabItems = [
        { title: 'Organizations', component: <OrganizationsPage onOpenOrg={handleOpenOrg} />, icon: Building2 },
    ];

    // The tab is the URL (/company/organization-profile), so it survives a refresh,
    // a shared link, and the remount the header does at the mobile breakpoint. The base is
    // explicit: this route has no splat of its own (it shares its base with /:orgId), so an
    // omitted base picked up the app-wide `/*` splat and redirected to /organizations → 404.
    const { activeTab, setActiveTab } = useTabRoute('/company/organization-profile', tabItems.map((t) => t.title));

    return (
        <>
            <PageTitle breadcrumbs={breadcrumbs}>Organization Profile</PageTitle>
            <ModuleTabBar
                tabItems={tabItems}
                activeTab={activeTab}
                onTabChange={setActiveTab}
                accessSection="settings.profile"
            />
        </>
    );
}

export default OrganizationProfileMain;
