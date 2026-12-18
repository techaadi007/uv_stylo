function decodeHeader(value) {
  if (!value) return null;
  try { return decodeURIComponent(value).slice(0, 100); }
  catch { return value.slice(0, 100); }
}

module.exports = function handler(request, response) {
  response.setHeader('Cache-Control', 'private, no-store, max-age=0');
  response.setHeader('Vary', 'x-vercel-ip-city, x-vercel-ip-country-region, x-vercel-ip-country');
  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET');
    return response.status(405).json({error:'Method not allowed'});
  }
  return response.status(200).json({
    city:decodeHeader(request.headers['x-vercel-ip-city']),
    countryRegion:decodeHeader(request.headers['x-vercel-ip-country-region']),
    countryCode:decodeHeader(request.headers['x-vercel-ip-country'])
  });
};
