/**
 * API Versioning middleware
 * Supports version in URL path: /api/v1/posts
 * AND version in header:        Accept-Version: v1
 *
 * Current version: v1
 * All existing routes work as /api/posts (no version = v1)
 */

const CURRENT_VERSION    = 'v1';
const SUPPORTED_VERSIONS = ['v1'];
const DEPRECATED_VERSIONS = [];

function versioningMiddleware(req, res, next) {
  // Check URL path version: /api/v1/posts → extract v1
  const urlVersionMatch = req.path.match(/^\/api\/(v\d+)\//);
  let version = null;

  if (urlVersionMatch) {
    version = urlVersionMatch[1];
    // Rewrite path to remove version prefix for downstream routing
    req.url = req.url.replace(`/api/${version}/`, '/api/');
  } else {
    // Check header: Accept-Version: v1
    version = req.headers['accept-version'] || CURRENT_VERSION;
  }

  // Validate version
  if (!SUPPORTED_VERSIONS.includes(version)) {
    return res.status(400).json({
      success:   false,
      errorCode: 'UNSUPPORTED_VERSION',
      message:   `API version '${version}' is not supported.`,
      supported: SUPPORTED_VERSIONS,
      current:   CURRENT_VERSION,
    });
  }

  // Add deprecation warning header if using old version
  if (DEPRECATED_VERSIONS.includes(version)) {
    res.set('Deprecation', 'true');
    res.set('Sunset', 'Sat, 1 Jan 2026 00:00:00 GMT');
    res.set('Link', `</api/${CURRENT_VERSION}>; rel="successor-version"`);
  }

  // Attach version to request for use in handlers
  req.apiVersion = version;
  res.set('X-API-Version', version);
  res.set('X-API-Current-Version', CURRENT_VERSION);

  next();
}

module.exports = { versioningMiddleware, CURRENT_VERSION, SUPPORTED_VERSIONS };
