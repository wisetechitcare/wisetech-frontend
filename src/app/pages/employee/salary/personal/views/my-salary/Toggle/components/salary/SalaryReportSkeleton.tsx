import { SkeletonBlock, SkeletonKpiCard, SkeletonTable, SkeletonForm } from '@app/modules/common/components/Skeleton';

export const SalaryReportPageSkeleton = () => (
  <div className="my-4 w-full px-0">
    <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      {Array.from({ length: 6 }).map((_, i) => (
        <SkeletonKpiCard key={i} />
      ))}
    </div>

    <SkeletonTable rows={4} cols={9} showTitle showHeader style={{ marginBottom: 32 }} />

    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {[
        { border: 'rgba(41,93,142,0.18)', bg: 'linear-gradient(135deg, #F0F7FF 0%, #E6F0FB 100%)' },
        { border: 'rgba(30, 58, 138,0.18)', bg: 'linear-gradient(135deg, #FBF0F1 0%, #F5E2E4 100%)' },
      ].map((style, i) => (
        <div
          key={i}
          style={{
            background: style.bg,
            border: `1px solid ${style.border}`,
            borderRadius: 14,
            padding: '16px 20px',
            minHeight: 200,
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 16,
            }}
          >
            <SkeletonBlock width={140} height={18} />
            <SkeletonBlock width={80} height={18} />
          </div>
          <BreakdownCardSkeleton rows={5} />
        </div>
      ))}
    </div>
  </div>
);

export const BreakdownCardSkeleton = ({ rows = 5 }: { rows?: number }) => (
  <div>
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: '2fr 1fr 1fr',
        gap: 8,
        marginBottom: 8,
        paddingBottom: 6,
        borderBottom: '1px solid rgba(0,0,0,0.06)',
      }}
    >
      {[0, 1, 2].map((i) => (
        <SkeletonBlock key={i} height={11} width="60%" />
      ))}
    </div>
    {Array.from({ length: rows }).map((_, r) => (
      <div
        key={r}
        style={{
          display: 'grid',
          gridTemplateColumns: '2fr 1fr 1fr',
          gap: 8,
          marginBottom: 10,
        }}
      >
        <SkeletonBlock height={13} width="75%" />
        <SkeletonBlock height={13} width="55%" />
        <SkeletonBlock height={13} width="65%" />
      </div>
    ))}
  </div>
);

export const GrossDistributionModalSkeleton = () => (
  <SkeletonForm fields={5} cols={2} showTitle showAction />
);
