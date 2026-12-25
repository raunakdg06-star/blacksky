import { useEffect, useState } from 'react';

const LIVE = 'https://cdn.star.nesdis.noaa.gov/GOES19/ABI/CONUS/GEOCOLOR/2500x1500.jpg';
const queries = { suppliers: 'clean room manufacturing', components: 'circuit board', simulate: 'wildfire from space', incidents: 'mission control room' };

export default function Banner({ tab }) {
  const name = tab.toLowerCase();
  const [photo, setPhoto] = useState(null);
  useEffect(() => {
    let current = true, timer;
    setPhoto(null);
    if (name === 'overview') {
      const refresh = () => setPhoto({ src: LIVE + '?t=' + Date.now(), text: 'Latest satellite view of the continental US. Image: CIRA/NOAA' });
      refresh(); timer = setInterval(refresh, 300000);
    } else {
      fetch('https://images-api.nasa.gov/search?media_type=image&q=' + encodeURIComponent(queries[name]))
        .then(r => r.json())
        .then(d => { const item = d.collection.items[0]; if (current && item) setPhoto({ src: item.links[0].href, text: item.data[0].title + '. Image: NASA' }); })
        .catch(() => {});
    }
    return () => { current = false; clearInterval(timer); };
  }, [name]);
  if (!photo) return null;
  return <figure className="banner"><img key={name} src={photo.src} alt={photo.text} onError={() => setPhoto(null)} /><figcaption>{photo.text}</figcaption></figure>;
}
