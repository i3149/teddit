module.exports = function(fetch) {
  const config = require('../config');

  // Module-level state
  let reddit_access_token = null;
  let reddit_refresh_token = null;
  let refreshInterval = null;

  const client_id_b64 = Buffer.from(
    `${config.reddit_client_id}:${config.reddit_client_secret}`
  ).toString('base64');

  const reddit_api_error_text =
    'Ensure your Reddit app credentials are correct in config. Reddit may also be experiencing issues.';

  // ─── Init ────────────────────────────────────────────────────────────────────

  this.initRedditApi = function() {
    if (!config.use_reddit_oauth) return null;

    // Web app flow: client_credentials (no device_id, no user context needed)
    const options = {
      body: 'grant_type=client_credentials',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Authorization': `Basic ${client_id_b64}`,
      },
      method: 'POST',
    };

    fetch('https://www.reddit.com/api/v1/access_token', options)
      .then(result => {
        if (result.status === 200) {
          return result.json().then(data => {
            if (data.access_token) {
              reddit_access_token = data.access_token;
              // client_credentials does not return a refresh token;
              // we re-authenticate from scratch on each refresh instead.
              console.log('Successfully obtained a Reddit API access token.');

              // Clear any existing interval before starting a new one
              if (refreshInterval) clearInterval(refreshInterval);
              refreshInterval = setInterval(
                () => this.refreshRedditToken(),
                1000 * 60 * 58   // ~58 minutes — tokens last 1 hour
              );
            } else {
              console.error(
                'Error obtaining Reddit API token — check your app credentials.',
                data
              );
            }
          });
        } else {
          console.error(
            `Reddit token request failed: ${result.status} – ${result.statusText}`
          );
          console.error(reddit_api_error_text);
        }
      })
      .catch(error => {
        console.error('Network error while obtaining Reddit API token:', error);
      });
  };

  // ─── Refresh ─────────────────────────────────────────────────────────────────

  this.refreshRedditToken = function() {
    if (!config.use_reddit_oauth) return;

    // client_credentials has no refresh token — just re-authenticate
    const options = {
      body: 'grant_type=client_credentials',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Authorization': `Basic ${client_id_b64}`,
      },
      method: 'POST',
    };

    fetch('https://www.reddit.com/api/v1/access_token', options)
      .then(result => {
        if (result.status === 200) {
          return result.json().then(data => {
            if (data.access_token) {
              reddit_access_token = data.access_token;
              console.log('Successfully refreshed the Reddit API access token.');
            } else {
              console.error('Error refreshing Reddit API token:', data);
            }
          });
        } else {
          console.error(
            `Reddit token refresh failed: ${result.status} – ${result.statusText}`
          );
          console.error(reddit_api_error_text);
        }
      })
      .catch(error => {
        console.error('Network error while refreshing Reddit API token:', error);
      });
  };

  // ─── Headers helper ──────────────────────────────────────────────────────────

  this.redditApiGETHeaders = function() {
    const cookies =
      'edgebucket=; _options={%22pref_gated_sr_optin%22:true,%22pref_quarantine_optin%22:true}';

    if (!config.use_reddit_oauth) {
      return { headers: { cookie: cookies }, method: 'GET' };
    }

    return {
      headers: {
        Authorization: `Bearer ${reddit_access_token}`,
        cookie: cookies,
      },
      method: 'GET',
    };
  };

  // ─── Auto-start ──────────────────────────────────────────────────────────────

  this.initRedditApi();
};
