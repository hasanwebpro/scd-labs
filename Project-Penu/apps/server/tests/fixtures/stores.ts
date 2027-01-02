/** Answers in the shape the stores use, with invented products, so tests never contact a real shop. */
export const darazSearch = (n = 2) => JSON.stringify({
  mods: { listItems: Array.from({ length: n }, (_, i) => ({
    name: `Wireless Headphones Model ${i + 1} &amp; Case`, nid: `90000${i}`, itemId: `90000${i}`, itemUrl: `//www.daraz.pk/products/headphones-i90000${i}-s1.html?search=1`,
    image: `https://static-01.daraz.pk/p/${i}.jpg`, price: i === 0 ? '2800' : '1499.0', priceShow: 'Rs. 2,800', originalPrice: i === 0 ? '5600' : '',
    ratingScore: '4.5', review: '120', sellerName: 'Test Audio House', inStock: true, description: ['Bluetooth 5.3', '40 hour battery'],
  })) },
  mainInfo: { totalResults: '80', page: '1', pageSize: '40' },
});
export const darazHtml = `<html><script>window.pageData={"mods":{"listItems":[{"name":"Embedded Kettle","nid":"77","itemUrl":"//www.daraz.pk/products/kettle-i77.html","image":"//static-01.daraz.pk/p/k.jpg","price":"3,250","inStock":true}]},"mainInfo":{}};window.other=1</script></html>`;
export const darazBlocked = JSON.stringify({ ret: ['FAIL_SYS_USER_VALIDATE'], data: { url: 'https://www.daraz.pk/punish' } });
export const darazProduct = `<html><head><meta property="og:title" content="Steel Kettle | Daraz.pk"/></head><body><script>
var __moduleData__ = {"data":{"root":{"fields":{"product":{"title":"Steel Kettle 1.8L","highlights":"<ul><li>Fast boil</li><li>Auto off</li></ul>"},"seller":{"name":"Kettle Shop"},
"review":{"ratings":{"average":4.2,"rateCount":31}},"skuGalleries":{"0":[{"src":"//static-01.daraz.pk/p/k1.jpg"},{"src":"//static-01.daraz.pk/p/k2.jpg"}]},
"skuInfos":{"0":{"stock":5,"price":{"salePrice":{"value":3000,"text":"Rs. 3,000"},"originalPrice":{"value":4000}}}}}}}};
</script></body></html>`;
export const shopifySearch = JSON.stringify({ resources: { results: { products: [
  { available: true, body: '<p>Soft <b>cotton</b> tee.</p>', compare_at_price_max: '2490.00', handle: 'basic-tee', id: 555, image: 'https://cdn.shopify.com/s/files/tee.jpg?v=1',
    price: '1990.00', title: 'Basic Tee', url: '/products/basic-tee?_pos=1&_psq=tee', vendor: 'Outfitters' },
  { available: false, body: '', compare_at_price_max: '0.00', handle: 'old-tee', id: 556, image: '//cdn.shopify.com/s/files/old.jpg', price: '990.00', title: 'Old Tee', url: '/products/old-tee', vendor: 'Outfitters' },
] } } });
export const shopifyProduct = JSON.stringify({ id: 555, title: 'Basic Tee', handle: 'basic-tee', description: '<p>Soft <b>cotton</b> tee.</p>', vendor: 'Outfitters',
  price: 199000, compare_at_price: 249000, available: true, images: ['//cdn.shopify.com/s/files/tee.jpg', '//cdn.shopify.com/s/files/tee-back.jpg'] });
export const jsonLdPage = `<html><script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"BreadcrumbList"},{"@type":"Product","name":"Phone X 128GB","description":"A phone.",
"image":["https://images.priceoye.pk/x.webp"],"sku":"PX128","aggregateRating":{"ratingValue":"4.7","reviewCount":"88"},"offers":{"@type":"Offer","price":"54,999","priceCurrency":"PKR","availability":"https://schema.org/InStock"}}]}</script></html>`;
