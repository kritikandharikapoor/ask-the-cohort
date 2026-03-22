'use client'

import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import styles from './page.module.css'

function timeAgo(dateStr) {
  const diff = Math.floor((Date.now() - new Date(dateStr)) / 1000)
  if (diff < 60) return `${diff}s ago`
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`
  return `${Math.floor(diff / 86400)}d ago`
}

export default function Home() {
  const [questions, setQuestions] = useState([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const [votingIds, setVotingIds] = useState(new Set())
  const [form, setForm] = useState({ name: '', question_text: '' })

  async function fetchQuestions() {
    const { data } = await supabase
      .from('questions')
      .select('*')
      .order('upvotes', { ascending: false })
      .order('created_at', { ascending: false })
    if (data) setQuestions(data)
    setLoading(false)
  }

  useEffect(() => {
    fetchQuestions()
  }, [])

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value })
    setError('')
    setSuccess(false)
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!form.name.trim()) return setError('Name is required.')
    if (!form.question_text.trim()) return setError('Question is required.')

    setSubmitting(true)
    const { error } = await supabase.from('questions').insert([{
      name: form.name.trim(),
      question_text: form.question_text.trim(),
    }])

    if (error) {
      setError('Something went wrong. Please try again.')
      setSubmitting(false)
      return
    }

    setForm({ name: '', question_text: '' })
    setSubmitting(false)
    setSuccess(true)
    fetchQuestions()
  }

  async function handleUpvote(id) {
    if (votingIds.has(id)) return
    setVotingIds(prev => new Set(prev).add(id))

    // Optimistic update
    setQuestions(prev =>
      prev
        .map(q => q.id === id ? { ...q, upvotes: q.upvotes + 1 } : q)
        .sort((a, b) => b.upvotes - a.upvotes || new Date(b.created_at) - new Date(a.created_at))
    )

    await supabase.rpc('increment_upvotes', { question_id: id })

    setVotingIds(prev => {
      const next = new Set(prev)
      next.delete(id)
      return next
    })
  }

  return (
    <main className={styles.main}>
      <header className={styles.header}>
        <h1 className={styles.logo}>Ask the Cohort</h1>
        <p className={styles.tagline}>Upvote what you want answered most</p>
      </header>

      <form className={styles.form} onSubmit={handleSubmit}>
        <input
          className={styles.input}
          type="text"
          name="name"
          placeholder="Your name"
          value={form.name}
          onChange={handleChange}
          maxLength={60}
        />
        <textarea
          className={styles.textarea}
          name="question_text"
          placeholder="What's your question?"
          value={form.question_text}
          onChange={handleChange}
          maxLength={400}
          rows={3}
        />
        {error && <p className={styles.error}>{error}</p>}
        {success && <p className={styles.successMsg}>Question posted! ✓</p>}
        <button className={styles.submitBtn} type="submit" disabled={submitting}>
          {submitting ? 'Posting...' : 'Ask it →'}
        </button>
      </form>

      <section className={styles.feed}>
        <p className={styles.feedLabel}>
          {!loading && `${questions.length} question${questions.length !== 1 ? 's' : ''} · sorted by votes`}
        </p>
        {loading ? (
          <p className={styles.empty}>Loading...</p>
        ) : questions.length === 0 ? (
          <p className={styles.empty}>No questions yet. Ask the first one!</p>
        ) : (
          questions.map((q) => (
            <article key={q.id} className={styles.card}>
              <div className={styles.cardBody}>
                <p className={styles.questionText}>{q.question_text}</p>
                <div className={styles.cardMeta}>
                  <span className={styles.askedBy}>asked by {q.name}</span>
                  <span className={styles.dot}>·</span>
                  <span className={styles.time}>{timeAgo(q.created_at)}</span>
                </div>
              </div>
              <button
                className={`${styles.upvoteBtn} ${votingIds.has(q.id) ? styles.voting : ''}`}
                onClick={() => handleUpvote(q.id)}
                disabled={votingIds.has(q.id)}
                aria-label="Upvote"
              >
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                  <path d="M7 2L12 8H2L7 2Z" fill="currentColor"/>
                </svg>
                <span className={styles.voteCount}>{q.upvotes}</span>
              </button>
            </article>
          ))
        )}
      </section>
    </main>
  )
}
