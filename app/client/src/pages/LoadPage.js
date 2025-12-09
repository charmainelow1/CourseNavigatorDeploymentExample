import '../css/LoadPage.css';
import { ColorRing } from 'react-loader-spinner';

function LoadPage() {
    return (
        <div className='load-page'>
            <div className='loader-spinner'>
            <ColorRing
                visible={true}
                height="150"
                width="150"
                ariaLabel="color-ring-loading"
                wrapperStyle={{}}
                wrapperClass="color-ring-wrapper"
                colors={['#0044ffff', '#0044ffff', '#0044ffff', '#0044ffff', '#0044ffff']}
            />
            </div>
            <p className='loading-text'>Loading...</p>
        </div>
    )
}

function LoadPageSmall() {
    return (
        <div className='load-page-small'>
            <div className='loader-spinner'>
            <ColorRing
                visible={true}
                height="100"
                width="100"
                ariaLabel="color-ring-loading"
                wrapperStyle={{}}
                wrapperClass="color-ring-wrapper"
                colors={['#0044ffff', '#0044ffff', '#0044ffff', '#0044ffff', '#0044ffff']}
            />
            </div>
        </div>
    )
}

export { LoadPage, LoadPageSmall }