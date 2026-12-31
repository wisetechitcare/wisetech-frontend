import {useEffect} from 'react'
import {Outlet, useLocation} from 'react-router-dom'
import {AsideDefault} from './components/aside/AsideDefault'
import {Footer} from './components/Footer'
import {HeaderWrapper} from './components/header/HeaderWrapper'
import {ScrollTop} from './components/ScrollTop'
import {Content} from './components/Content'
import {PageDataProvider} from './core'
import {SidebarCollapseProvider} from './core/SidebarCollapseContext'
import {PinnedMenuProvider} from './core/PinnedMenuContext'
import {NavTransformProvider} from '@/contexts/NavTransformContext'
import {WorkspaceShellState} from '@components/workspace/WorkspaceShellContext'
import {MenuComponent} from '../assets/ts/components'
import {BottomNav} from '@components/navigation/BottomNavigation'
import {NotificationCenter} from '@components/notifications'
import {useHomeBrand} from '@hooks/useHomeBrand'
import BirthdayCelebration from '@app/modules/common/utils/BirthdayConfetti'
import './premium-layout.css'

const MasterLayout = () => {
  const location = useLocation()
  // Tab title + favicon follow the logged-in home org (not hardcoded WiseTech).
  useHomeBrand()

  useEffect(() => {
    setTimeout(() => {
      MenuComponent.reinitialization()
    }, 500)
  }, [location.key])

  return (
    <PageDataProvider>
      {/* Scoped to the layout, not App — the unmount cleanup strips
          `data-nav-transform` on logout so the auth screens never carry it. */}
      <NavTransformProvider>
      {/* Shell state sits ABOVE the header: the header's breadcrumb is the shell's
          breadcrumb (see DefaultTitle), and a consumer cannot live outside its provider.
          Renders its children untouched in classic-sidebar mode. */}
      <WorkspaceShellState>
      <SidebarCollapseProvider>
      <PinnedMenuProvider>
      <div className='page d-flex flex-row flex-column-fluid'>
        <AsideDefault />
        {/* pb-app-inset: the ONE bottom-chrome reservation (layout contract, ds/styles/tokens.css). */}
        <div className='wrapper d-flex flex-column flex-row-fluid pb-app-inset!' id='kt_wrapper'>
          <HeaderWrapper />

          <div id='kt_content' className='content d-flex flex-column flex-column-fluid p-0 m-0'>
            {/* The legacy "← All navigation" bar is gone. It existed because Transform mode
                had no standing navigation of its own; the workspace shell's application rail
                is that navigation now, and on Home the bar was pointing at the very screen
                you were already looking at. Its breadcrumb lives in WorkspaceHeader. */}

            {/* Phones and tablets only, where the header has room for just a button. */}
            <BirthdayCelebration placement='strip' />

            <div className='post d-flex flex-column-fluid p-0 m-0' id='kt_post'>
              <Content>
                <Outlet />
              </Content>
            </div>
          </div>
          <Footer />
        </div>
      </div>

      {/* Mobile-only bottom navigation (renders null on desktop) */}
      <BottomNav />

      {/* Floating notification snackbar + expandable notification center */}
      <NotificationCenter />

      <ScrollTop />
      </PinnedMenuProvider>
      </SidebarCollapseProvider>
      </WorkspaceShellState>
      </NavTransformProvider>
    </PageDataProvider>
  )
}

export { MasterLayout }
