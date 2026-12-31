import { PageActionAside } from '~/components/modules/page/PageActionAside'
import { ArticleRightAside } from '~/components/modules/shared/ArticleRightAside'
import { ReadIndicatorForMobile } from '~/components/modules/shared/ReadIndicator'
import { LayoutRightSidePortal } from '~/providers/shared/LayoutRightSideProvider'
import { WrappedElementProvider } from '~/providers/shared/WrappedElementProvider'

import {
  MarkdownImageRecordProviderInternal,
  MarkdownSelection,
  PageMarkdown,
} from './pageExtra'

const PageDetail = ({ params }: { params: { slug: string } }) => {
  return (
    <WrappedElementProvider eoaDetect>
      <ReadIndicatorForMobile />
      <MarkdownImageRecordProviderInternal>
        <MarkdownSelection>
          <PageMarkdown />
        </MarkdownSelection>
      </MarkdownImageRecordProviderInternal>

      <LayoutRightSidePortal>
        <ArticleRightAside showReadIndicator={params.slug !== 'about-me'}>
          <PageActionAside />
        </ArticleRightAside>
      </LayoutRightSidePortal>
    </WrappedElementProvider>
  )
}
export default PageDetail
