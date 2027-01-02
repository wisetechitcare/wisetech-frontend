// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { store } from '@redux/store';
import { logoutUser, redirect, saveToken } from '@redux/slices/auth';

vi.mock('../App', async () => ({ App: (await import('react-router-dom')).Outlet }));
vi.mock('./PrivateRoutes', () => ({ PrivateRoutes: () => <p>Signed in</p> }));
vi.mock('../modules/auth', () => ({ AuthPage: () => <p>Sign in</p>, Logout: () => null, getAuth: () => undefined }));
vi.mock('../modules/platform/PlatformRoutes', () => ({ PlatformRoutes: () => null }));
vi.mock('../modules/platform/bootstrapSupportView', () => ({ bootstrapSupportViewIfNeeded: async () => null }));
vi.mock('@components/navigation/BottomNavigation/useIsMobile', () => ({ useHomePath: () => '/dashboard' }));
vi.mock('@pages/employee/companies/contacts/components/GoogleContactsCallback', () => ({ default: () => null }));
vi.mock('@pages/share/ShareRedirect', () => ({ default: () => null }));
vi.mock('@pages/share/SharedFile', () => ({ default: () => null }));
vi.mock('@pages/public/careers/CareersApplyPage', () => ({ default: () => null }));

const signIn = () => act(() => {
  store.dispatch(saveToken('token'));
  store.dispatch(redirect(true));
});
const signOut = () => act(() => {
  store.dispatch(logoutUser());
  store.dispatch(redirect(false));
});
/** The router reads the address when its module loads. */
const visit = async (path: string) => {
  window.history.replaceState(null, '', path);
  vi.resetModules();
  vi.doMock('@redux/store', () => ({ store }));
  const { AppRoutes } = await import('./AppRoutes');
  render(<Provider store={store}><AppRoutes /></Provider>);
};

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  signOut();
});
afterEach(cleanup);

it.each([['/purchase/items/item-1', '/purchase/items/item-1'], ['/finance', '/dashboard']])(
  'a visit to %s while signed out ends at %s after signing in', async (from, to) => {
    await visit(from);
    await screen.findByText('Sign in');
    signIn();
    await screen.findByText('Signed in');
    expect(window.location.pathname).toBe(to);
    await waitFor(() => expect(sessionStorage.length).toBe(0));
  });

it('signing out on a product does not send the next person there', async () => {
  signIn();
  await visit('/purchase/items/item-1');
  await screen.findByText('Signed in');
  signOut();
  await screen.findByText('Sign in');
  expect(sessionStorage.length).toBe(0);
});
