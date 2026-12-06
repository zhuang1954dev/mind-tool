import { Fragment } from 'react'
import type { Segment } from '../core/model'
import { needsTrailingFiller } from './contentDom'
import { renderFormula } from './formula'
import type { LoadImage } from './imageUrl'
import { NodeImageView } from './NodeImageView'

export function NodeContent({ content, loadImage }: { content: Segment[]; loadImage: LoadImage }) {
  return (
    <>
      {content.map((segment, index) => {
        switch (segment.type) {
          case 'text':
            return <Fragment key={index}>{segment.text}</Fragment>
          case 'formula':
            return (
              <span
                key={index}
                className="mind-formula"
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
