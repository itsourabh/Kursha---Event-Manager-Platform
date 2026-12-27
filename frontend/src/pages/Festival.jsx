import React from 'react';
import '../style/global.css';

const festivals = [
  {
    title: 'Diwali',
    date: 'October 29, 2027 (indicative)',
    description: 'Festival of lights, celebrated with lamps, family gatherings, and sweets.',
  },
  {
    title: 'Holi',
    date: 'March 22, 2027 (indicative)',
    description: 'Festival of colors that welcomes spring and celebrates togetherness.',
  },
  {
    title: 'Navratri',
    date: 'October 1–9, 2027 (indicative)',
    description: 'A nine-night celebration honoring the many forms of the divine feminine.',
  },
  {
    title: 'Dussehra',
    date: 'October 10, 2027 (indicative)',
    description: 'Celebrates the victory of good over evil.',
  },
  {
    title: 'Ganesh Chaturthi',
    date: 'September 4, 2027 (indicative)',
    description: 'A celebration honoring Lord Ganesha, especially prominent in Maharashtra.',
  },
  {
    title: 'Onam',
    date: 'September 12, 2027 (indicative)',
    description: 'A harvest festival celebrated in Kerala with feasts, flowers, and cultural events.',
  },
  {
    title: 'Pongal',
    date: 'January 14, 2027',
    description: 'A Tamil harvest festival giving thanks for the harvest and the Sun.',
  },
  {
    title: 'Eid al-Fitr',
    date: 'March 10, 2027 (tentative; moon sighting)',
    description: 'A Muslim celebration marking the end of Ramadan; its date follows the lunar calendar.',
  },
];

const nationalHolidays = [
  {
    title: 'Republic Day',
    date: 'January 26, 2027',
    description: 'Marks the adoption of the Constitution of India in 1950.',
  },
  {
    title: 'Independence Day',
    date: 'August 15, 2027',
    description: 'Commemorates India’s independence in 1947.',
  },
  {
    title: 'Gandhi Jayanti',
    date: 'October 2, 2027',
    description: 'National holiday honoring Mahatma Gandhi’s birth.',
  },
];

function FestivalCard({ title, description, date }) {
  return (
    <article className="festival-card">
      <div className="festival-card__icon" aria-hidden="true">✦</div>
      <div>
        <h3>{title}</h3>
        {date && <p className="festival-card__date">{date}</p>}
        <p>{description}</p>
      </div>
    </article>
  );
}

function Festival() {
  return (
    <main className="festivals-page">
      <header className="festivals-page__header">
        <p className="festivals-page__eyebrow">Culture and celebration</p>
        <h1>Indian Festivals &amp; Holidays</h1>
        <p>Explore Indian celebrations and holidays with their 2027 dates.</p>
      </header>

      <section className="festival-section" aria-labelledby="indian-festivals-title">
        <h2 id="indian-festivals-title">Indian Festivals</h2>
        <div className="festival-grid">
          {festivals.map((festival) => (
            <FestivalCard key={festival.title} {...festival} />
          ))}
        </div>
      </section>

      <section className="festival-section" aria-labelledby="national-holidays-title">
        <h2 id="national-holidays-title">National Holidays</h2>
        <div className="festival-grid">
          {nationalHolidays.map((holiday) => (
            <FestivalCard key={holiday.title} {...holiday} />
          ))}
        </div>
      </section>

      <p className="festivals-page__note">
        Dates marked indicative can vary by region and Panchang; Eid depends on moon sighting. Confirm local dates before planning. Check the Calendar page for KURSHA events.
      </p>
    </main>
  );
}

export default Festival;