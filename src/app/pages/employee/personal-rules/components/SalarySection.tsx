import { safeJsonParse } from '@utils/safeJson';
import React, { useState, useEffect } from 'react';
import { Card, CardContent } from '@/ds/ui/card';
import { fetchConfiguration } from '@services/company';
import { GROSS_PAY, DEDUCTIONS } from '@constants/configurations-key';
import Loader from '@app/modules/common/utils/Loader';
import { AppIcon } from '@app/modules/common/components/ui/AppIcon';
import { currencyPrefix } from '@utils/currency';

interface SalarySectionProps {
  sectionRef?: (el: HTMLDivElement | null) => void;
}

const SalarySection: React.FC<SalarySectionProps> = ({ sectionRef }) => {
  const [isLoading, setIsLoading] = useState(true);
  const [grossPayItems, setGrossPayItems] = useState<any[]>([]);
  const [deductionRules, setDeductionRules] = useState<any[]>([]);
  const [professionalTax, setProfessionalTax] = useState<any[]>([]);
  const [providentFund, setProvidentFund] = useState<string>('');
  const [professionalFees, setProfessionalFees] = useState<string>('');

  useEffect(() => {
    const loadData = async () => {
      try {
        setIsLoading(true);

        // Load GROSS_PAY configuration
        const grossPayResponse = await fetchConfiguration(GROSS_PAY);
        const grossPayConfig = safeJsonParse(grossPayResponse?.data?.configuration?.configuration || '{}');

        // Convert grossPay object to array
        const grossPayArray = Object.entries(grossPayConfig || {}).map(([key, value]) => ({
          name: key,
          value: value
        }));
        setGrossPayItems(grossPayArray);

        // Load DEDUCTIONS configuration
        const deductionsResponse = await fetchConfiguration(DEDUCTIONS);
        const deductionsConfig = safeJsonParse(deductionsResponse?.data?.configuration?.configuration || '{}');

        // Parse deduction rules (assuming it's stored in a specific format)
        if (deductionsConfig['Late Check-in']) {
          setDeductionRules([{
            name: 'Late Check-in',
            period: deductionsConfig['Late Check-in']?.period || '4 Days',
            value: deductionsConfig['Late Check-in']?.value || '50% of 1 day'
          }]);
        }

        // Parse professional tax (assuming Maharashtra rates)
        if (deductionsConfig['Professional Tax']) {
          setProfessionalTax(deductionsConfig['Professional Tax'] || [
            { range: 'Male - Till ₹7500', deduction: 'NIL' },
            { range: 'Male  - ₹7501-₹10000', deduction: '₹175 per month' },
            { range: 'Male - More than ₹10000', deduction: '₹200 per month except February, ₹300 in February' },
            { range: 'Female - Till ₹25000', deduction: 'NIL' },
            { range: 'Female - Above ₹25000', deduction: '₹200 per month except Febraury, ₹300 in February' }
          ]);
        } else {
          // Default professional tax rates
          setProfessionalTax([
            { range: 'Male - Till ₹7500', deduction: 'NIL' },
            { range: 'Male  - ₹7501-₹10000', deduction: '₹175 per month' },
            { range: 'Male - More than ₹10000', deduction: '₹200 per month except February, ₹300 in February' },
            { range: 'Female - Till ₹25000', deduction: 'NIL' },
            { range: 'Female - Above ₹25000', deduction: '₹200 per month except Febraury, ₹300 in February' }
          ]);
        }

        // Parse provident fund
        setProvidentFund(deductionsConfig['EPF'] || '12%');

        // Parse professional fees (mirrors PF behavior)
        const pfeesRaw =
          deductionsConfig?.professionalFees?.deduction ??
          deductionsConfig?.['Professional Fees']?.value;
        const pfeesType =
          deductionsConfig?.professionalFees?.type ??
          deductionsConfig?.['Professional Fees']?.type ??
          'number';
        if (pfeesRaw !== undefined && pfeesRaw !== null && pfeesRaw !== '') {
          setProfessionalFees(
            pfeesType === 'percentage' ? `${pfeesRaw}%` : `${currencyPrefix()}${pfeesRaw}`
          );
        } else {
          setProfessionalFees('₹0');
        }

      } catch (error) {
        console.error('[SalarySection] Error loading data:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadData();
  }, []);

  const Divider: React.FC = () => (
    <div className="my-5 h-px w-full bg-border" />
  );

  if (isLoading) {
    return <Loader />;
  }

  return (
    <Card ref={sectionRef} variant="panel" className="w-full gap-0 py-0">
      <CardContent className="flex flex-col gap-5 px-6 pt-5 pb-11">
        <div className="flex items-center gap-4">
          <div className="flex size-11 items-center justify-center rounded-full bg-primary/10">
            <AppIcon name="wallet" className="fs-2" />
          </div>
          <p className="m-0 text-[19px] font-semibold tracking-[0.19px]">
            Salary
          </p>
        </div>

        {/* Deduction Rules */}
        {deductionRules.length > 0 && (
          <>
            <div>
              <div style={{ marginBottom: '16px' }}>
                <p style={{
                  fontFamily: 'Barlow, sans-serif',
                  fontWeight: 600,
                  fontSize: '16px',
                  letterSpacing: '0.16px',
                  textTransform: 'uppercase',
                  color: '#000',
                  margin: 0
                }}>
                  Deductions Rules
                </p>
                <p style={{
                  fontFamily: 'Inter, sans-serif',
                  fontWeight: 500,
                  fontSize: '14px',
                  color: '#8998ab',
                  margin: 0
                }}>
                  Salary deduction policies
                </p>
              </div>

              <div style={{ paddingLeft: '24px' }}>
                {/* Header */}
                <div className="mb-3 grid w-full grid-cols-1 gap-2 sm:grid-cols-3"><div>
                    <p style={{
                      fontFamily: 'Inter, sans-serif',
                      fontWeight: 500,
                      fontSize: '14px',
                      color: '#8998ab',
                      margin: 0
                    }}>
                      Name
                    </p>
                  </div><div>
                    <p style={{
                      fontFamily: 'Inter, sans-serif',
                      fontWeight: 500,
                      fontSize: '14px',
                      color: '#8998ab',
                      margin: 0
                    }}>
                      Period
                    </p>
                  </div><div>
                    <p style={{
                      fontFamily: 'Inter, sans-serif',
                      fontWeight: 500,
                      fontSize: '14px',
                      color: '#8998ab',
                      margin: 0
                    }}>
                      Deduction/Value
                    </p>
                  </div></div>

                {/* Data */}
                {deductionRules.map((rule, index) => (
                  <div key={index} className="mb-2 grid w-full grid-cols-1 gap-2 sm:grid-cols-3"><div>
                      <p style={{
                        fontFamily: 'Inter, sans-serif',
                        fontWeight: 500,
                        fontSize: '14px',
                        color: '#000',
                        margin: 0
                      }}>
                        {rule.name}
                      </p>
                    </div><div>
                      <p style={{
                        fontFamily: 'Inter, sans-serif',
                        fontWeight: 400,
                        fontSize: '14px',
                        color: '#000',
                        margin: 0
                      }}>
                        {rule.period}
                      </p>
                    </div><div>
                      <p style={{
                        fontFamily: 'Inter, sans-serif',
                        fontWeight: 400,
                        fontSize: '14px',
                        color: '#000',
                        margin: 0
                      }}>
                        {rule.value}
                      </p>
                    </div></div>
                ))}
              </div>
            </div>

            <Divider />
          </>
        )}

        {/* Gross Pay Distribution */}
        {grossPayItems.length > 0 && (
          <>
            <div>
              <div style={{ marginBottom: '16px' }}>
                <p style={{
                  fontFamily: 'Barlow, sans-serif',
                  fontWeight: 600,
                  fontSize: '16px',
                  letterSpacing: '0.16px',
                  textTransform: 'uppercase',
                  color: '#000',
                  margin: 0
                }}>
                  Gross Pay Distribution
                </p>
                <p style={{
                  fontFamily: 'Inter, sans-serif',
                  fontWeight: 500,
                  fontSize: '14px',
                  color: '#8998ab',
                  margin: 0
                }}>
                  Salary components breakdown
                </p>
              </div>

              <div style={{ paddingLeft: '24px' }}>
                {/* Header */}
                <div className="mb-3 grid w-full grid-cols-1 gap-2 sm:grid-cols-12"><div className="sm:col-span-8">
                    <p style={{
                      fontFamily: 'Inter, sans-serif',
                      fontWeight: 500,
                      fontSize: '14px',
                      color: '#8998ab',
                      margin: 0
                    }}>
                      Name
                    </p>
                  </div><div className="sm:col-span-4">
                    <p style={{
                      fontFamily: 'Inter, sans-serif',
                      fontWeight: 500,
                      fontSize: '14px',
                      color: '#8998ab',
                      margin: 0,
                      textAlign: 'right'
                    }}>
                      Value
                    </p>
                  </div></div>

                {/* Data */}
                {grossPayItems.map((item, index) => (
                  <div key={index} className="mb-2 grid w-full grid-cols-1 gap-2 sm:grid-cols-12"><div className="sm:col-span-8">
                      <p style={{
                        fontFamily: 'Inter, sans-serif',
                        fontWeight: 500,
                        fontSize: '14px',
                        color: '#000',
                        margin: 0
                      }}>
                        {item.name}
                      </p>
                    </div><div className="sm:col-span-4">
                      <p style={{
                        fontFamily: 'Inter, sans-serif',
                        fontWeight: 400,
                        fontSize: '14px',
                        color: '#000',
                        margin: 0,
                        textAlign: 'right'
                      }}>
                        {item.value}
                      </p>
                    </div></div>
                ))}
              </div>
            </div>

            <Divider />
          </>
        )}

        {/* Professional Tax */}
        <div>
          <div style={{ marginBottom: '16px' }}>
            <p style={{
              fontFamily: 'Barlow, sans-serif',
              fontWeight: 600,
              fontSize: '16px',
              letterSpacing: '0.16px',
              textTransform: 'uppercase',
              color: '#000',
              margin: 0
            }}>
              professional tax
            </p>
            <p style={{
              fontFamily: 'Inter, sans-serif',
              fontWeight: 500,
              fontSize: '14px',
              color: '#8998ab',
              margin: 0
            }}>
              State professional tax deduction rates
            </p>
          </div>

          <div style={{ paddingLeft: '24px' }}>
            {/* Header */}
            <div className="mb-3 grid w-full grid-cols-1 gap-2 sm:grid-cols-2"><div>
                <p style={{
                  fontFamily: 'Inter, sans-serif',
                  fontWeight: 500,
                  fontSize: '14px',
                  color: '#8998ab',
                  margin: 0
                }}>
                  Salary per month
                </p>
              </div><div>
                <p style={{
                  fontFamily: 'Inter, sans-serif',
                  fontWeight: 500,
                  fontSize: '14px',
                  color: '#8998ab',
                  margin: 0
                }}>
                  Deduction
                </p>
              </div></div>

            {/* Data */}
            {professionalTax.map((tax, index) => (
              <div key={index} className="mb-2 grid w-full grid-cols-1 gap-2 sm:grid-cols-2"><div>
                  <p style={{
                    fontFamily: 'Inter, sans-serif',
                    fontWeight: 500,
                    fontSize: '14px',
                    color: '#000',
                    margin: 0
                  }}>
                    {tax.range}
                  </p>
                </div><div>
                  <p style={{
                    fontFamily: 'Inter, sans-serif',
                    fontWeight: 400,
                    fontSize: '14px',
                    color: '#000',
                    margin: 0
                  }}>
                    {tax.deduction}
                  </p>
                </div></div>
            ))}
          </div>
        </div>

        <Divider />

        {/* Provident Fund */}
        <div>
          <div style={{ marginBottom: '16px' }}>
            <p style={{
              fontFamily: 'Barlow, sans-serif',
              fontWeight: 600,
              fontSize: '16px',
              letterSpacing: '0.16px',
              textTransform: 'uppercase',
              color: '#000',
              margin: 0
            }}>
              Provident Fund
            </p>
            <p style={{
              fontFamily: 'Inter, sans-serif',
              fontWeight: 500,
              fontSize: '14px',
              color: '#8998ab',
              margin: 0
            }}>
              Employee provident fund contribution
            </p>
          </div>

          <div style={{ paddingLeft: '24px' }}>
            {/* Header */}
            <div className="mb-3 grid w-full grid-cols-1 gap-2 sm:grid-cols-12"><div className="sm:col-span-8">
                <p style={{
                  fontFamily: 'Inter, sans-serif',
                  fontWeight: 500,
                  fontSize: '14px',
                  color: '#8998ab',
                  margin: 0
                }}>
                  Salary per month
                </p>
              </div><div className="sm:col-span-4">
                <p style={{
                  fontFamily: 'Inter, sans-serif',
                  fontWeight: 500,
                  fontSize: '14px',
                  color: '#8998ab',
                  margin: 0
                }}>
                  Deduction
                </p>
              </div></div>

            {/* Data */}
            <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-12"><div className="sm:col-span-8">
                <p style={{
                  fontFamily: 'Inter, sans-serif',
                  fontWeight: 500,
                  fontSize: '14px',
                  color: '#000',
                  margin: 0
                }}>
                  Employee Provident Fund (EPF)
                </p>
              </div><div className="sm:col-span-4">
                <p style={{
                  fontFamily: 'Inter, sans-serif',
                  fontWeight: 400,
                  fontSize: '14px',
                  color: '#000',
                  margin: 0
                }}>
                  {providentFund}
                </p>
              </div></div>
          </div>
        </div>

        <Divider />

        {/* Professional Fees */}
        <div>
          <div style={{ marginBottom: '16px' }}>
            <p style={{
              fontFamily: 'Barlow, sans-serif',
              fontWeight: 600,
              fontSize: '16px',
              letterSpacing: '0.16px',
              textTransform: 'uppercase',
              color: '#000',
              margin: 0
            }}>
              Tax Deducted at Source (TDS)
            </p>
            <p style={{
              fontFamily: 'Inter, sans-serif',
              fontWeight: 500,
              fontSize: '14px',
              color: '#8998ab',
              margin: 0
            }}>
              Monthly Tax Deducted at Source (TDS) deduction
            </p>
          </div>

          <div style={{ paddingLeft: '24px' }}>
            <div className="mb-3 grid w-full grid-cols-1 gap-2 sm:grid-cols-12"><div className="sm:col-span-8">
                <p style={{
                  fontFamily: 'Inter, sans-serif',
                  fontWeight: 500,
                  fontSize: '14px',
                  color: '#8998ab',
                  margin: 0
                }}>
                  Salary per month
                </p>
              </div><div className="sm:col-span-4">
                <p style={{
                  fontFamily: 'Inter, sans-serif',
                  fontWeight: 500,
                  fontSize: '14px',
                  color: '#8998ab',
                  margin: 0
                }}>
                  Deduction
                </p>
              </div></div>

            <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-12"><div className="sm:col-span-8">
                <p style={{
                  fontFamily: 'Inter, sans-serif',
                  fontWeight: 500,
                  fontSize: '14px',
                  color: '#000',
                  margin: 0
                }}>
                  Tax Deducted at Source (TDS)
                </p>
              </div><div className="sm:col-span-4">
                <p style={{
                  fontFamily: 'Inter, sans-serif',
                  fontWeight: 400,
                  fontSize: '14px',
                  color: '#000',
                  margin: 0
                }}>
                  {professionalFees}
                </p>
              </div></div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default SalarySection;
