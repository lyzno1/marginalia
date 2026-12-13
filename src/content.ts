import { getCollection, type CollectionEntry } from 'astro:content'
import { buildSite, type Item as ModelItem, type Row as ModelRow } from './content-model'

export {
  RESERVED_NAMES,
  buildSite,
  excerpt,
  feedRows,
  fullDate,
  isoOffset,
  linkCard,
  monthDay,
  noteExcerpt,
  noteHref,
  noteStamp,
  postHref,
  postStamp,
  readingMinutes,
  shortDate,
  shortDateEn,
  fullDateEn,
  thisYear,
  toDate,
  translationHref,
  type Stamp,
} from './content-model'

export type Note = CollectionEntry<'notes'>
export type Post = CollectionEntry<'posts'>
export type Translation = CollectionEntry<'translations'>
export type Item = ModelItem<Note, Post>
export type Row = ModelRow<Note, Post>

export async function loadSite() {
  return buildSite(
    await getCollection('notes'),
    await getCollection('posts'),
    await getCollection('translations'),
  )
}
