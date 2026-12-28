import { useEffect, useState } from 'react'
import { request, type GuideArticle } from './api'
import { Notice, PageHead, t, type Lang } from './ui'

export default function Guide({ lang, onFile }: { lang: Lang; onFile: () => void }) {
  return (
    <>
      <PageHead title={t(lang, 'الدليل الطلابي', 'Guide étudiant', 'ⴰⵎⵏⵉⵔ')} />
      <Articles key={lang} lang={lang} onFile={onFile} />
    </>
  )
}

function Articles({ lang, onFile }: { lang: Lang; onFile: () => void }) {
  const [articles, setArticles] = useState<GuideArticle[]>()
  const [error, setError] = useState('')
  const [attempt, retry] = useState(0)
  const [index, select] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    request<GuideArticle[]>('/api/guide?language=' + lang, { signal: controller.signal })
      .then(setArticles)
      .catch((reason) => {
        if (!controller.signal.aborted) setError(reason.message)
      })
    return () => controller.abort()
  }, [attempt, lang])

  if (error)
    return (
      <Notice error>
        {error}{' '}
        <button
          className="button secondary"
          onClick={() => {
            setError('')
            retry(attempt + 1)
          }}
        >
          {t(lang, 'إعادة المحاولة', 'Réessayer')}
        </button>
      </Notice>
    )
  if (!articles) return <p role="status">{t(lang, 'جار التحميل…', 'Chargement…')}</p>
  if (!articles.length)
    return (
      <Notice>{t(lang, 'لا توجد مقالات منشورة بهذه اللغة.', 'Aucun article publié dans cette langue.')}</Notice>
    )
  return (
    <div className="guide-layout">
      <div className="guide-list">
        {articles.map((article, i) => (
          <button key={article.id} aria-pressed={i === index} onClick={() => select(i)}>
            {article.title}
          </button>
        ))}
      </div>
      <article className="panel guide-article" style={{ overflowWrap: 'anywhere' }}>
        <h2>{articles[index].title}</h2>
        <p style={{ whiteSpace: 'pre-wrap' }}>{articles[index].body}</p>
        <button className="button primary" onClick={onFile}>
          {t(lang, 'تقديم شكاية', 'Déposer une plainte')}
        </button>
      </article>
    </div>
  )
}
