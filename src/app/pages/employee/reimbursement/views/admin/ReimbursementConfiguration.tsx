import React, { useState } from 'react';
import { CircleQuestionMark, Flag, ShieldCheck } from 'lucide-react';
import { Tabs, TabsContent } from '@/ds/ui/tabs';
import Settings from './Settings';
import ReimbursementEmployeeLimit from './ReimbursementEmployeeLimit';
import QueryTopics from './QueryTopics';

enum ConfigurationTab {
  CATEGORIES = 'categories',
  LIMITS = 'limits',
  TOPICS = 'topics',
}

const TABS = [
  { id: ConfigurationTab.CATEGORIES, label: 'Reimbursement Categories', icon: Flag },
  { id: ConfigurationTab.LIMITS, label: 'Employee Limits', icon: ShieldCheck },
  { id: ConfigurationTab.TOPICS, label: 'Question Topics', icon: CircleQuestionMark },
];

/**
 * Reimbursement → Configure: categories, per-employee limits and question topics.
 *
 * The kit Tabs — the same control as the Payment tab's Queue / History. Only the open panel is
 * mounted (each one fetches its own data), as before.
 */
const ReimbursementConfiguration: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ConfigurationTab>(ConfigurationTab.CATEGORIES);

  return (
    <Tabs
      variant="pill"
      aria-label="Configuration"
      className="gap-4 py-4"
      tabs={TABS}
      activeTabId={activeTab}
      onTabChange={setActiveTab}
    >
      <TabsContent value={ConfigurationTab.CATEGORIES}>{activeTab === ConfigurationTab.CATEGORIES && <Settings />}</TabsContent>
      <TabsContent value={ConfigurationTab.LIMITS}>{activeTab === ConfigurationTab.LIMITS && <ReimbursementEmployeeLimit />}</TabsContent>
      <TabsContent value={ConfigurationTab.TOPICS}>{activeTab === ConfigurationTab.TOPICS && <QueryTopics />}</TabsContent>
    </Tabs>
  );
};

export default ReimbursementConfiguration;
