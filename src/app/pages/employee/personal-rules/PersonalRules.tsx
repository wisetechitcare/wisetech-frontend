import React, { useEffect, useState, useRef } from 'react';
import AttendanceSection from './components/AttendanceSection';
import LeavesSection from './components/LeavesSection';
import { Button } from '@/ds/ui/button';
import { Menu, X } from 'lucide-react';

const PersonalRules: React.FC = () => {
  const [activeSection, setActiveSection] = useState<string>('attendance');
  const [showSidebar, setShowSidebar] = useState<boolean>(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const sectionRefs = useRef<{ [key: string]: HTMLDivElement | null }>({});

  useEffect(() => {
    const handleScroll = () => {
      const scrollPosition = window.scrollY + 200;
      const sections = ['attendance', 'leaves'];

      for (let i = sections.length - 1; i >= 0; i--) {
        const section = sections[i];
        const element = sectionRefs.current[section];

        if (element) {
          const elementTop = element.getBoundingClientRect().top + window.scrollY;
          if (elementTop <= scrollPosition) {
            setActiveSection(section);
            break;
          }
        }
      }
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToSection = (sectionId: string) => {
    const element = sectionRefs.current[sectionId];
    if (element) {
      const elementTop = element.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({
        top: elementTop - 100,
        behavior: 'smooth',
      });
    }
  };

  const SidebarLink: React.FC<{ section: string; label: string }> = ({ section, label }) => {
    const isActive = activeSection === section;

    const handleClick = () => {
      scrollToSection(section);
      setShowSidebar(false);
    };

    return (
      <button
        type="button"
        data-wt-control="row"
        onClick={handleClick}
        className={`flex h-6 items-center justify-center overflow-hidden px-2 py-1.5 text-sm font-medium whitespace-pre transition-colors ${
          isActive ? 'text-primary' : 'text-foreground'
        }`}
      >
        {label}
      </button>
    );
  };

  return (
    <div className="flex min-h-screen flex-col items-end gap-4 bg-muted/40 p-5">
      <div className="flex w-full items-center justify-between">
        <p className="m-0 text-2xl font-semibold tracking-[0.24px]">Rules</p>
      </div>

      <div className="mb-3 w-full lg:hidden">
        <Button
          size="sm"
          type="button"
          onClick={() => setShowSidebar(!showSidebar)}
        >
          <Menu aria-hidden className="size-4" />
          Menu
        </Button>
      </div>

      <div className="grid w-full grid-cols-1 gap-3 lg:grid-cols-12">
        <aside className="hidden shrink-0 flex-col items-start gap-6 lg:col-span-2 lg:flex">
          <nav className="flex flex-col items-start gap-2">
            <SidebarLink section="attendance" label="Attendance" />
            <SidebarLink section="leaves" label="Leaves" />
          </nav>
        </aside>

        {showSidebar && (
          <div
            data-wt-control="backdrop"
            className="fixed inset-0 z-50 bg-black/50 lg:hidden"
            onClick={() => setShowSidebar(false)}
          >
            <div
              data-wt-control="container"
              className="h-full w-[250px] bg-background p-4 shadow-md"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-4 flex items-center justify-between">
                <h5 className="m-0 text-base font-semibold">Menu</h5>
                <Button
                  variant="outline"
                  size="icon-sm"
                  type="button"
                  aria-label="Close"
                  onClick={() => setShowSidebar(false)}
                >
                  <X aria-hidden className="size-4" />
                </Button>
              </div>
              <nav className="flex flex-col gap-2">
                <SidebarLink section="attendance" label="Attendance" />
                <SidebarLink section="leaves" label="Leaves" />
              </nav>
            </div>
          </div>
        )}

        <div className="col-span-1 lg:col-span-10">
          <div
            ref={contentRef}
            className="flex w-full flex-col items-start gap-4"
          >
            <AttendanceSection
              sectionRef={(el) => {
                sectionRefs.current['attendance'] = el;
              }}
            />
            <LeavesSection
              sectionRef={(el) => {
                sectionRefs.current['leaves'] = el;
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default PersonalRules;
