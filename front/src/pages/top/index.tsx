import React, { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from '@tanstack/react-router';
import styles from './index.module.scss';
import DemoCard from './demo-card';

const cx = (...classes: Array<string | false | null | undefined>) =>
  classes
    .filter(Boolean)
    .map(cls => styles[cls as string])
    .filter(Boolean)
    .join(' ');

function TopPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [expandedFaq, setExpandedFaq] = useState<number | null>(null);

  const [visibleFeatures, setVisibleFeatures] = useState<
    Record<string, boolean>
  >({});
  const featuresRef = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          const id = entry.target.getAttribute('data-id');
          if (id) {
            setVisibleFeatures(prev => ({
              ...prev,
              [id]: entry.isIntersecting,
            }));
          }
        });
      },
      { threshold: 0.2 }
    );

    featuresRef.current.forEach(el => {
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, []);

  const toggleFaq = (index: number) => {
    setExpandedFaq(expandedFaq === index ? null : index);
  };

  const renderFeatureIllustration = (id: string, title: string) => {
    // Map IDs to image file names
    const imageMap: Record<string, string> = {
      'ai-correction': '/feature-1.png',
      'recipient-based': '/feature-2.png',
      'individual-check': '/feature-3.png',
      'multi-suggestions': '/feature-4.png',
      'past-email-learning': '/feature-5.png',
    };

    const imagePath = imageMap[id];

    return (
      <div className={cx('illustration-content', `illustration-${id}`)}>
        <img
          src={imagePath}
          alt={title.replace('\n', '')}
          className={cx('feature-image')}
          loading="lazy"
        />
      </div>
    );
  };

  const features = [
    {
      id: 'ai-correction',
      icon: '🤖',
      title: t('landing.features.aiCorrection.title'),
      description: t('landing.features.aiCorrection.description'),
    },
    {
      id: 'recipient-based',
      icon: '📊',
      title: t('landing.features.recipientBased.title'),
      description: t('landing.features.recipientBased.description'),
    },
    {
      id: 'individual-check',
      icon: '✅',
      title: t('landing.features.individualCheck.title'),
      description: t('landing.features.individualCheck.description'),
    },
    {
      id: 'multi-suggestions',
      icon: '💡',
      title: t('landing.features.multiSuggestions.title'),
      description: t('landing.features.multiSuggestions.description'),
    },
    {
      id: 'past-email-learning',
      icon: '🕰️',
      title: t('landing.features.pastEmailLearning.title'),
      description: t('landing.features.pastEmailLearning.description'),
    },
  ];

  const faqs = [
    {
      question: t('landing.faq.items.0.question'),
      answer: t('landing.faq.items.0.answer'),
    },
    {
      question: t('landing.faq.items.1.question'),
      answer: t('landing.faq.items.1.answer'),
    },
    {
      question: t('landing.faq.items.2.question'),
      answer: t('landing.faq.items.2.answer'),
    },
    {
      question: t('landing.faq.items.3.question'),
      answer: t('landing.faq.items.3.answer'),
    },
  ];

  return (
    <div className={cx('landing-page')}>
      {/* Hero Section */}
      <section className={cx('hero-section')}>
        <div className={cx('hero-content')}>
          <h1 className={cx('hero-title')}>{t('landing.hero.title')}</h1>
          <p className={cx('hero-subtitle')}>{t('landing.hero.subtitle')}</p>
        </div>

        <DemoCard />
      </section>

      <section className={cx('features-section')}>
        <div className={cx('features-container-bento')}>
          {features.map((feature, index) => (
            <div
              key={feature.id}
              className={cx(
                'feature-card',
                `feature-${feature.id}`,
                visibleFeatures[feature.id] && 'visible'
              )}
              ref={el => {
                featuresRef.current[index] = el;
              }}
              data-id={feature.id}
            >
              <h3 className={cx('feature-title')}>
                {feature.title.split('\n').map((line, i) => (
                  <React.Fragment key={i}>
                    {line}
                    {i < feature.title.split('\n').length - 1 && <br />}
                  </React.Fragment>
                ))}
              </h3>

              <div className={cx('feature-illustration-wrapper')}>
                {renderFeatureIllustration(feature.id, feature.title)}
              </div>

              <p className={cx('feature-description')}>
                {feature.description.split('\n').map((line, i) => (
                  <React.Fragment key={i}>
                    {line}
                    {i < feature.description.split('\n').length - 1 && <br />}
                  </React.Fragment>
                ))}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works Section */}
      <section className={cx('how-it-works-section')}>
        <h2 className={cx('section-title')}>{t('landing.howItWorks.title')}</h2>
        <div className={cx('steps-container')}>
          <div className={cx('step')}>
            <div className={cx('step-number')}>1</div>
            <div className={cx('step-content')}>
              <h3>{t('landing.howItWorks.step1.title')}</h3>
              <p>{t('landing.howItWorks.step1.description')}</p>
            </div>
          </div>
          <div className={cx('step-arrow')}>→</div>
          <div className={cx('step')}>
            <div className={cx('step-number')}>2</div>
            <div className={cx('step-content')}>
              <h3>{t('landing.howItWorks.step2.title')}</h3>
              <p>{t('landing.howItWorks.step2.description')}</p>
            </div>
          </div>
          <div className={cx('step-arrow')}>→</div>
          <div className={cx('step')}>
            <div className={cx('step-number')}>3</div>
            <div className={cx('step-content')}>
              <h3>{t('landing.howItWorks.step3.title')}</h3>
              <p>{t('landing.howItWorks.step3.description')}</p>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className={cx('faq-section')}>
        <h2 className={cx('section-title')}>{t('landing.faq.title')}</h2>
        <div className={cx('faq-container')}>
          {faqs.map((faq, index) => (
            <div
              key={index}
              className={cx('faq-item', expandedFaq === index && 'expanded')}
            >
              <button
                className={cx('faq-question')}
                onClick={() => toggleFaq(index)}
              >
                <span>{faq.question}</span>
                <span className={cx('faq-toggle')}>
                  {expandedFaq === index ? '−' : '+'}
                </span>
              </button>
              {expandedFaq === index && (
                <div className={cx('faq-answer')}>
                  <p>{faq.answer}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Final CTA Section */}
      <section className={cx('final-cta-section')}>
        <h2 className={cx('cta-title')}>{t('landing.finalCta.title')}</h2>
        <p className={cx('cta-subtitle')}>{t('landing.finalCta.subtitle')}</p>
        <button
          className={cx('final-cta-button')}
          onClick={() => navigate({ to: '/signup' })}
        >
          {t('landing.finalCta.button')}
        </button>
      </section>
    </div>
  );
}

export default TopPage;
