import type { Segment } from '../core/model'
import { inlineHtml, needsTrailingFiller } from './contentDom'
import { renderFormula } from './formula'
import type { LoadImage } from './imageUrl'
import { NodeImageView } from './NodeImageView'

export function NodeContent({ content, loadImage }: { content: Segment[]; loadImage: LoadImage }) {
  return (
    <>
      {content.map((segment, index) => {
        switch (segment.type) {
          case 'text':
            return <span key={index} className="mind-text" dangerouslySetInnerHTML={{ __html: inlineHtml(segment.text) }} />
          case 'formula':
            return (
              <span
                key={index}
                className="inline-block leading-[normal] whitespace-nowrap"
                dangerouslySetInnerHTML={{ __html: renderFormula(segment.latex) }}
              />
            )
          case 'image':
            return <NodeImageView key={index} image={segment} load={loadImage} />
        }
      })}
      {needsTrailingFiller(content) && '​'}
    </>
  )
}
