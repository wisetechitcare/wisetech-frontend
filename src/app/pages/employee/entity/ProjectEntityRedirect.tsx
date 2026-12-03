import { useEffect, useState } from 'react';
import { Alert, AlertDescription, AlertTitle } from '@/ds/ui/alert';
import { CircleAlert, TriangleAlert } from 'lucide-react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { getAllProjectDataForOverviewById } from '@services/projects';

/**
 * Legacy URL bridge: /projects/:projectId → /project/:leadId.
 *
 * Under the unified entity model the detail page is always the lead's page.
 * Old bookmarks, notifications and in-app links that still point at a project
 * id resolve here to the owning lead. Orphan projects (no linked lead — only
 * possible for rows created outside the lead pipeline) get an explanatory
 * dead-end instead of a broken page.
 */
const ProjectEntityRedirect = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const [state, setState] = useState<'loading' | 'orphan' | 'missing'>('loading');

  useEffect(() => {
    let cancelled = false;
    async function resolve() {
      if (!projectId) {
        setState('missing');
        return;
      }
      try {
        const data = await getAllProjectDataForOverviewById(projectId);
        const project = data?.projectDataById;
        if (!project) {
          if (!cancelled) setState('missing');
          return;
        }
        const leadId = project?.leads?.[0]?.id;
        if (leadId) {
          // Arriving via a project URL = project context, so land on the project
          // path: the detail page reads the view off the path segment.
          navigate(`/project/${leadId}`, { replace: true });
        } else if (!cancelled) {
          setState('orphan');
        }
      } catch (err) {
        console.error('Failed to resolve project → lead:', err);
        if (!cancelled) setState('missing');
      }
    }
    resolve();
    return () => { cancelled = true; };
  }, [projectId, navigate]);

  if (state === 'loading') {
    return (
      <div className="d-flex justify-content-center align-items-center" style={{ minHeight: '400px' }}>
        <div className="spinner-border text-primary" role="status">
          <span className="visually-hidden">Loading...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <Alert variant="warning">
        <TriangleAlert aria-hidden />
        <AlertTitle>
          {state === 'missing' ? 'Project Not Found' : 'Project Not Linked'}
        </AlertTitle>
        <AlertDescription className="space-y-3">
          {state === 'missing' ? (
            <p>Project not found or failed to load.</p>
          ) : (
            <p>
              This project is not linked to any lead, so it has no unified detail page.
              Every project should originate from a lead — link it by editing the lead
              that owns it, or recreate it through the lead pipeline.
            </p>
          )}
          <p>
            <Link to="/leads" className="font-medium text-foreground underline underline-offset-2">
              Go to Leads &amp; Projects
            </Link>
          </p>
        </AlertDescription>
      </Alert>
    </div>
  );
};

export default ProjectEntityRedirect;
