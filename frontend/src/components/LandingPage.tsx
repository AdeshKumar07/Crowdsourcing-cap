import { useEffect, useState } from 'react'
import { HeroEcosystem } from './landing/HeroEcosystem'
import {
  BarChartIcon,
  BellIcon,
  BriefcaseIcon,
  BuildingIcon,
  GitBranchIcon,
  ShieldCheckIcon,
  SparklesIcon,
  UsersIcon,
} from './landing/LandingIcons'
import { ProductShowcase } from './landing/ProductShowcase'

interface LandingPageProps {
  isAuthenticated: boolean
  onNavigate: (path: string) => void
  onSignOut: () => void
}

const TIMELINE_STEPS = [
  {
    num: '01',
    title: 'Submit a societal challenge',
    description: 'Citizens and organizations report real local problems with location, category, and urgency context.',
  },
  {
    num: '02',
    title: 'AI analysis and government validation',
    description: 'AI assists with categorization, priority scoring, and duplicate checks while authorities validate submissions.',
  },
  {
    num: '03',
    title: 'Institutional collaboration',
    description: 'Universities, students, faculty mentors, and industry partners form verified teams around approved problems.',
  },
  {
    num: '04',
    title: 'Solution development and tracking',
    description: 'Teams submit proposals, execute milestones, deliver prototypes, and track real-world implementation.',
  },
]

const STAKEHOLDERS = [
  {
    role: 'Citizens',
    tag: 'Community Signal',
    summary: 'Share local civic challenges and follow transparent progress from review to real-world solution.',
  },
  {
    role: 'Government Authorities',
    tag: 'Validation & Triage',
    summary: 'Review submissions in structured queues with conflict-of-interest guards and AI triage support.',
  },
  {
    role: 'Universities',
    tag: 'Research Capacity',
    summary: 'Verify student and faculty members, publish capabilities, and sponsor multidisciplinary teams.',
  },
  {
    role: 'Students',
    tag: 'Solution Builders',
    summary: 'Collaborate on validated public challenges, draft proposals, and ship measurable deliverables.',
  },
  {
    role: 'Faculty Mentors',
    tag: 'Technical Guidance',
    summary: 'Supervise student teams through architecture reviews, milestone checks, and implementation.',
  },
  {
    role: 'Industry Partners',
    tag: 'Scale & Support',
    summary: 'Provide mentorship, infrastructure, and funding offers to bring validated solutions to scale.',
  },
]

export function LandingPage({ isAuthenticated, onNavigate, onSignOut }: LandingPageProps) {
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    const els = Array.from(document.querySelectorAll('.lp-reveal'))
    if (!('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('in'))
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('in')
            observer.unobserve(entry.target)
          }
        })
      },
      { threshold: 0.1 },
    )
    els.forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [])

  function handleExplore() {
    if (isAuthenticated) {
      onNavigate('/dashboard')
    } else {
      document.getElementById('explore')?.scrollIntoView({ behavior: 'smooth' })
    }
  }

  return (
    <div className="lp-shell" id="top">
      <header className="topbar lp-topbar">
        <a
          href="/"
          className="brand"
          onClick={(e) => {
            e.preventDefault()
            onNavigate('/')
          }}
        >
          <span className="brand-mark small">SC</span>
          <span>
            Challenge<span className="brand-light"> Commons</span>
          </span>
        </a>

        <button
          type="button"
          className="lp-menu-btn"
          aria-expanded={menuOpen}
          aria-label="Toggle navigation menu"
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          {menuOpen ? '✕' : '☰'}
        </button>

        <nav className={`lp-nav ${menuOpen ? 'open' : ''}`} aria-label="Primary">
          <a href="#explore" onClick={() => setMenuOpen(false)}>
            Explore Challenges
          </a>
          <a href="#how-it-works" onClick={() => setMenuOpen(false)}>
            How It Works
          </a>
          <a href="#about" onClick={() => setMenuOpen(false)}>
            About
          </a>

          <div className="lp-nav-actions">
            {isAuthenticated ? (
              <>
                <button type="button" className="action-btn" onClick={onSignOut}>
                  Sign Out
                </button>
                <button type="button" className="action-btn approve" onClick={() => onNavigate('/dashboard')}>
                  Open Dashboard
                </button>
              </>
            ) : (
              <>
                <button type="button" className="action-btn" onClick={() => onNavigate('/login')}>
                  Login
                </button>
                <button type="button" className="action-btn approve" onClick={() => onNavigate('/register')}>
                  Get Started
                </button>
              </>
            )}
          </div>
        </nav>
      </header>

      <main>
        <section className="lp-hero">
          <div className="lp-container lp-hero-grid">
            <div className="lp-hero-copy">
              <p className="eyebrow">COMMUNITY INNOVATION · SIH26043</p>
              <h1>Make Local Problems Impossible to Ignore.</h1>
              <p className="lp-hero-sub">
                Bring citizens, government, universities, students, mentors and industry together to transform real
                societal challenges into meaningful solutions.
              </p>
              <div className="lp-hero-actions">
                <button type="button" className="hero-cta lp-cta-lime" onClick={handleExplore}>
                  Explore Challenges <span>↘</span>
                </button>
                <button
                  type="button"
                  className="lp-btn-hero-outline"
                  onClick={() => onNavigate(isAuthenticated ? '/dashboard' : '/register')}
                >
                  {isAuthenticated ? 'Open Dashboard' : 'Get Started'} →
                </button>
              </div>
              <div className="lp-hero-meta">
                <span>
                  01 <i /> ROLE-BASED PORTALS
                </span>
                <span>AI-ASSISTED TRIAGE &amp; LIFECYCLE TRACKING</span>
              </div>
            </div>

            <HeroEcosystem />
          </div>
        </section>

        <section className="lp-section lp-intro-band" aria-label="Platform introduction">
          <div className="lp-container lp-intro-grid">
            <div>
              <p className="eyebrow">WHY CHALLENGECOMMONS EXISTS</p>
              <h2>Closing the gap between local problems and the people who can solve them.</h2>
            </div>
            <div className="lp-intro-copy">
              <p className="muted">
                Communities see civic and societal challenges every day, but reports often remain fragmented across
                unconnected channels. ChallengeCommons provides one structured, role-based platform where citizens
                surface issues, government authorities validate them, and universities, students, mentors, and industry
                collaborate to deliver lasting solutions.
              </p>
              <div className="lp-intro-tags">
                <span className="category-pill">
                  <i /> Structured Civic Intake
                </span>
                <span className="category-pill">
                  <i /> AI Decision Support
                </span>
                <span className="category-pill">
                  <i /> End-to-End Delivery
                </span>
              </div>
            </div>
          </div>
        </section>

        <section className="lp-section lp-reveal">
          <div className="lp-container">
            <ProductShowcase isAuthenticated={isAuthenticated} onNavigate={onNavigate} />
          </div>
        </section>

        <section className="lp-section lp-surface-band lp-reveal" id="features">
          <div className="lp-container">
            <div className="lp-section-head">
              <p className="eyebrow">PLATFORM CAPABILITIES</p>
              <h2>Built as one cohesive system from discovery to impact</h2>
            </div>

            <div className="lp-bento-grid">
              <article className="lp-bento-card lp-bento-span-6 lp-bento-forest">
                <div className="lp-bento-top">
                  <span className="lp-icon-box forest">
                    <SparklesIcon />
                  </span>
                  <span className="lp-bento-pill">FastAPI + Gemini</span>
                </div>
                <h3>AI Challenge Analysis</h3>
                <p>
                  Suggests categories, evaluates priority, flags potential duplicates, and recommends aligned
                  universities while keeping human reviewers in control.
                </p>
                <div className="lp-bento-mini">
                  <span>Categorization</span>
                  <span>Priority Score</span>
                  <span>Duplicate Guard</span>
                  <span>University Match</span>
                </div>
              </article>

              <article className="lp-bento-card lp-bento-span-6">
                <div className="lp-bento-top">
                  <span className="lp-icon-box">
                    <ShieldCheckIcon />
                  </span>
                  <span className="lp-bento-pill light">Governance</span>
                </div>
                <h3>Government Validation</h3>
                <p>
                  Structured review queues with self-review conflict guards, internal notes, and transparent status
                  transitions.
                </p>
                <div className="lp-bento-chain">
                  <span>Submitted</span>
                  <i>→</i>
                  <span>Under Review</span>
                  <i>→</i>
                  <span className="ok">Approved</span>
                </div>
              </article>

              <article className="lp-bento-card lp-bento-span-4">
                <span className="lp-icon-box">
                  <BuildingIcon />
                </span>
                <h3>University Collaboration</h3>
                <p>Institutions manage profiles, approve student/faculty members, and anchor solution teams.</p>
              </article>

              <article className="lp-bento-card lp-bento-span-4">
                <span className="lp-icon-box">
                  <UsersIcon />
                </span>
                <h3>Student &amp; Mentor Ecosystem</h3>
                <p>Students and faculty mentors showcase expertise and collaborate on validated societal problems.</p>
              </article>

              <article className="lp-bento-card lp-bento-span-4">
                <span className="lp-icon-box">
                  <BriefcaseIcon />
                </span>
                <h3>Industry Partnerships</h3>
                <p>Verified partners offer mentorship, technical resources, and funding support for promising teams.</p>
              </article>

              <article className="lp-bento-card lp-bento-span-6">
                <div className="lp-bento-top">
                  <span className="lp-icon-box">
                    <GitBranchIcon />
                  </span>
                  <span className="lp-bento-pill light">Execution</span>
                </div>
                <h3>Project Lifecycle Tracking</h3>
                <p>
                  Approved proposals initialize tracked projects with milestones, deliverables, and implementation
                  records.
                </p>
                <div className="lp-progress-track" aria-hidden="true">
                  <span style={{ width: '74%' }} />
                </div>
              </article>

              <article className="lp-bento-card lp-bento-span-3">
                <span className="lp-icon-box">
                  <BellIcon />
                </span>
                <h3>Notifications</h3>
                <p>In-app alerts keep every stakeholder updated on reviews, team activity, and milestones.</p>
              </article>

              <article className="lp-bento-card lp-bento-span-3">
                <span className="lp-icon-box">
                  <BarChartIcon />
                </span>
                <h3>Analytics</h3>
                <p>Role-based analytics dashboards and admin monitoring track real platform progress.</p>
              </article>
            </div>
          </div>
        </section>

        <section className="lp-section lp-reveal" id="how-it-works">
          <div className="lp-container">
            <div className="lp-section-head">
              <p className="eyebrow">HOW IT WORKS</p>
              <h2>Four clear stages from local signal to lasting solution</h2>
            </div>

            <div className="lp-timeline">
              {TIMELINE_STEPS.map((item) => (
                <article key={item.num} className="lp-timeline-step">
                  <span className="lp-timeline-num">{item.num}</span>
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="lp-section lp-surface-band lp-reveal" id="participants">
          <div className="lp-container">
            <div className="lp-section-head">
              <p className="eyebrow">WHO CAN PARTICIPATE</p>
              <h2>One platform tailored to six collaborative roles</h2>
            </div>

            <div className="lp-stakeholder-grid">
              {STAKEHOLDERS.map((item) => (
                <article key={item.role} className="lp-stakeholder-card">
                  <span className="category-pill">
                    <i /> {item.tag}
                  </span>
                  <h3>{item.role}</h3>
                  <p>{item.summary}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="lp-final-cta">
          <div className="lp-container lp-final-cta-inner">
            <p className="eyebrow">JOIN CHALLENGECOMMONS</p>
            <h2>Be the reason a real-world problem gets solved.</h2>
            <p className="lp-final-sub">
              Create your account to submit local challenges, or sign in to collaborate across institutions.
            </p>
            <div className="lp-hero-actions lp-center-actions">
              <button
                type="button"
                className="hero-cta lp-cta-lime"
                onClick={() => onNavigate(isAuthenticated ? '/dashboard' : '/register')}
              >
                {isAuthenticated ? 'Open Dashboard' : 'Get Started'} <span>↘</span>
              </button>
              <button
                type="button"
                className="lp-btn-hero-outline"
                onClick={() => onNavigate(isAuthenticated ? '/dashboard' : '/login')}
              >
                {isAuthenticated ? 'Explore Challenges' : 'Login'} →
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="lp-footer" id="about">
        <div className="lp-container lp-footer-grid">
          <div>
            <div className="brand">
              <span className="brand-mark small">SC</span>
              <span>
                Challenge<span className="brand-light"> Commons</span>
              </span>
            </div>
            <p className="lp-footer-desc">
              Digital Platform for Crowdsourcing Societal Challenges &amp; Collaborative Problem Solving (SIH26043).
            </p>
          </div>
          <div>
            <h4>Navigation</h4>
            <ul>
              <li>
                <a href="#top">Home</a>
              </li>
              <li>
                <a href="#explore">Explore Challenges</a>
              </li>
              <li>
                <a href="#how-it-works">How It Works</a>
              </li>
              <li>
                <a href="#features">Capabilities</a>
              </li>
            </ul>
          </div>
          <div>
            <h4>Account</h4>
            <ul>
              <li>
                <button type="button" onClick={() => onNavigate('/login')}>
                  Login
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/register')}>
                  Get Started
                </button>
              </li>
              {isAuthenticated && (
                <li>
                  <button type="button" onClick={() => onNavigate('/dashboard')}>
                    Dashboard
                  </button>
                </li>
              )}
            </ul>
          </div>
        </div>
        <div className="lp-container lp-footer-bottom">
          <span>© 2026 ChallengeCommons · SIH26043</span>
          <span>LOCAL KNOWLEDGE. COLLECTIVE ACTION.</span>
        </div>
      </footer>
    </div>
  )
}
