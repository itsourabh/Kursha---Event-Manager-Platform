// import { useEffect, useState } from 'react';
// import { Link, useParams } from 'react-router-dom';
// import CategoryFilter from '../component/CategoryFilter';
// import API_BASE from '../api';
// import '../style/global.css';

// function NewsCover({ media, imageUrl, title }) {
//   const src = imageUrl || (media?.url
//     ? media.url.startsWith('http') ? media.url : `${API_BASE}${media.url}`
//     : '');
//   if (!src) {
//     return <div className="blog-card__placeholder" aria-label="No cover image" />;
//   }

//   return (
//     <img
//       alt={media?.altText || title}
//       className="blog-card__image"
//       src={src}
//     />
//   );
// }

// function News() {
//   const [posts, setPosts] = useState([]);
//   const [categories, setCategories] = useState([]);
//   const [selectedCategory, setSelectedCategory] = useState('');
//   const [loading, setLoading] = useState(true);
//   const [error, setError] = useState('');

//   useEffect(() => {
//     let cancelled = false;

//     setLoading(true);
//     setError('');
//     const query = selectedCategory ? `?category=${encodeURIComponent(selectedCategory)}` : '';
//     Promise.all([
//       fetch(`${API_BASE}/api/content/news${query}`).then(async (response) => {
//         const payload = await response.json();
//         if (!response.ok) throw new Error(payload.message || 'Unable to load news.');
//         return payload;
//       }),
//       fetch(`${API_BASE}/api/categories`).then(async (response) => {
//         const payload = await response.json();
//         if (!response.ok) throw new Error(payload.message || 'Unable to load categories.');
//         return payload;
//       }),
//     ])
//       .then(([content, availableCategories]) => {
//         if (!cancelled) {
//           setPosts(Array.isArray(content.items) ? content.items : []);
//           setCategories(Array.isArray(availableCategories) ? availableCategories : []);
//         }
//       })
//       .catch((requestError) => {
//         if (!cancelled) setError(requestError.message);
//       })
//       .finally(() => {
//         if (!cancelled) setLoading(false);
//       });

//     return () => {
//       cancelled = true;
//     };
//   }, [selectedCategory]);

//   return (
//     <main className="blogs-page">
//       <h1>News</h1>
//       {categories.length > 0 && (
//         <CategoryFilter categories={categories} onChange={setSelectedCategory} value={selectedCategory} />
//       )}
//       {loading && <p className="blogs-page__message">Loading news…</p>}
//       {error && <p className="blogs-page__message blogs-page__message--error" role="alert">{error}</p>}
//       {!loading && !error && posts.length === 0 && (
//         <p className="blogs-page__message">No published news posts yet.</p>
//       )}
//       <div className="blog-grid">
//         {posts.map((post) => (
//           <Link className="blog-card-link" key={post._id} to={`/news/${encodeURIComponent(post.slug)}`}>
//             <article className="blog-card">
//               <NewsCover imageUrl={post.imageUrl} media={post.coverMedia} title={post.title} />
//               <div className="blog-card__content">
//                 {post.category?.name && <span className="content-category">{post.category.name}</span>}
//                 <h2>{post.title}</h2>
//                 {post.summary && <p>{post.summary}</p>}
//               </div>
//             </article>
//           </Link>
//         ))}
//       </div>
//     </main>
//   );
// }

// export function NewsDetail() {
//   const { idOrSlug } = useParams();
//   const [post, setPost] = useState(null);
//   const [loading, setLoading] = useState(true);
//   const [error, setError] = useState('');

//   useEffect(() => {
//     let cancelled = false;

//     fetch(`${API_BASE}/api/content/news/${encodeURIComponent(idOrSlug)}`)
//       .then(async (response) => {
//         const payload = await response.json();
//         if (!response.ok) throw new Error(payload.message || 'Unable to load this news post.');
//         return payload;
//       })
//       .then((payload) => {
//         if (!cancelled) setPost(payload);
//       })
//       .catch((requestError) => {
//         if (!cancelled) setError(requestError.message);
//       })
//       .finally(() => {
//         if (!cancelled) setLoading(false);
//       });

//     return () => {
//       cancelled = true;
//     };
//   }, [idOrSlug]);

//   if (loading) return <main className="blog-detail"><p>Loading news…</p></main>;
//   if (error) return <main className="blog-detail"><p className="blogs-page__message--error" role="alert">{error}</p></main>;
//   if (!post) return <main className="blog-detail"><p>News post not found.</p></main>;

//   return (
//     <main className="blog-detail">
//       <Link className="blog-detail__back" to="/news">← All news</Link>
//       <article>
//         {(post.imageUrl || post.coverMedia?.url) && (
//           <NewsCover imageUrl={post.imageUrl} media={post.coverMedia} title={post.title} />
//         )}
//         <h1>{post.title}</h1>
//         {post.publishedAt && (
//           <time className="blog-detail__date" dateTime={post.publishedAt}>
//             {new Date(post.publishedAt).toLocaleDateString()}
//           </time>
//         )}
//         {post.category?.name && <p className="content-category">{post.category.name}</p>}
//         {post.summary && <p className="blog-detail__summary">{post.summary}</p>}
//         <div className="blog-detail__body">{post.body}</div>
//       </article>
//     </main>
//   );
// }

// export default News;