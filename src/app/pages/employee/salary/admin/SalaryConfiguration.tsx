import React, { useState } from 'react';
import { LayoutGrid, Settings, SlidersHorizontal, SquareMinus, Wallet } from 'lucide-react';
import GrossPayDistribution from './views/salary-configuration/GrossPayDistribution';
import DeductionRules from './views/salary-configuration/DeductionRules';
import CustomRules from './views/salary-configuration/CustomRules';
import GeneralSettings from './views/salary-configuration/GeneralSettings';
import DeductionMaster from './views/salary-configuration/DeductionMaster';
import { ConfigPageLayout, C, KEYFRAMES } from '@app/modules/configuration';
import type { ConfigTab } from '@app/modules/configuration';

const TABS: ConfigTab[] = [
  { id: 'general',   label: 'General Settings',       icon: Settings },
  { id: 'gross',     label: 'Gross Pay Distribution', icon: Wallet },
  { id: 'deduction', label: 'Deduction Rules',        icon: SquareMinus },
  { id: 'custom',    label: 'Custom Rules',           icon: SlidersHorizontal },
  { id: 'master',    label: 'Salary Master',          icon: LayoutGrid },
];

const SALARY_CONFIG_CSS = `
  /* The padded frame Gross Pay Distribution and Custom Rules still draw (sc-container). */
  @media (max-width: 767.98px) {
    .sc-container { padding: 20px !important; gap: 20px !important; }
  }
  @media (max-width: 575.98px) {
    .sc-container { padding: 14px !important; gap: 14px !important; }
  }
  @media (max-width: 400px) {
    .sc-container { padding: 10px !important; }
  }
`;

const SalaryConfiguration: React.FC = () => {
  const [activeTab, setActiveTab] = useState<string>('general');

  return (
    <>
      <style>{KEYFRAMES}</style>
      <style>{SALARY_CONFIG_CSS}</style>
      <div
        className="container-fluid py-6 px-0 cfg-fade-in"
        style={{ maxWidth: '100%', backgroundColor: C.bgPage }}
      >
        <ConfigPageLayout
          tabs={TABS}
          activeTab={activeTab}
          onTabChange={setActiveTab}
        >
          <div key={activeTab} className="cfg-fade-in">
            {activeTab === 'general'   && <GeneralSettings />}
            {activeTab === 'gross'     && <GrossPayDistribution />}
            {activeTab === 'deduction' && <DeductionRules />}
            {activeTab === 'custom'    && <CustomRules />}
            {activeTab === 'master'    && <DeductionMaster />}
          </div>
        </ConfigPageLayout>
      </div>
    </>
  );
};

export default SalaryConfiguration;
