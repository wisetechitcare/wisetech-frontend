

import {FC} from 'react'
import clsx from 'clsx'
import {useLayout} from '../core'
import {KTIcon} from "@metronic/helpers";

const Footer: FC = () => {
  const {classes} = useLayout()
  return (
    <div className='footer py-1 d-flex align-items-center max-shell:hidden!' id='kt_footer'>
      {/*begin::Container*/}
      <div className={clsx(classes.footerContainer, 'd-flex flex-column flex-md-row flex-stack')}>
        {/*begin::Copyright*/}
        <div className='text-gray-900 order-2 order-md-1 d-flex align-items-center'>
          <span className='text-gray-500 me-1'>Build with ❤️ by</span>
          <a
            href='https://www.kaiznova.com/'
            target='_blank'
            rel='noreferrer'
            className='d-inline-flex align-items-center text-hover-primary me-2'
          >
            <img
              src='/media/brand/kaiznova-wordmark-light.png'
              alt='KAIZNOVA'
              className='theme-light-show'
              style={{height: '14px', width: 'auto'}}
            />
            <img
              src='/media/brand/kaiznova-wordmark-dark.png'
              alt='KAIZNOVA'
              className='theme-dark-show'
              style={{height: '14px', width: 'auto'}}
            />
          </a>
        </div>
        {/*end::Copyright*/}

        {/*begin::Menu*/}
        {/* <ul className='menu menu-gray-600 menu-hover-primary order-1'>
          <li className='menu-item'>
            <a href='https://keenthemes.com/metronic' target='_blank' className='menu-link px-2'>
              <KTIcon iconName='setting-2' className='fs-4 me-2' /> Settings
            </a>
          </li>
          <li className='menu-item'>
            <a href='https://keenthemes.com/metronic' target='_blank' className='menu-link px-2'>
              <KTIcon iconName='update-file' className='fs-4 me-2' /> Updates
            </a>
          </li>
          <li className='menu-item'>
            <a href='https://keenthemes.com/metronic' target='_blank' className='menu-link px-2'>
              <KTIcon iconName='question-2' className='fs-4 me-2' /> Help 
            </a>
          </li>
          <li className='menu-item'>
            <a href='https://keenthemes.com/metronic' target='_blank' className='menu-link px-2'>
              <div className='footer__status'></div> Status
            </a>
          </li>
        </ul> */}
        {/*end::Menu*/}
      </div>
      {/*end::Container*/}
    </div>
  )
}

export {Footer}
