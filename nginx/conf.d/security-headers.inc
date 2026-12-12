# nginx/conf.d/security-headers.inc
#
# Security headers for the HTTPS server. Included at server level AND in every
# location that sets its own add_header: nginx drops all inherited add_header
# directives in a location that defines any of its own.
# (.inc, not .conf, so nginx.conf's `include conf.d/*.conf` doesn't load it at http level.)
#
# Story 8.1 AC2-3: HSTS, X-Frame-Options, CSP, X-Content-Type-Options.

add_header Strict-Transport-Security "max-age=63072000; includeSubDomains; preload" always;
add_header X-Frame-Options "DENY" always;
add_header X-Content-Type-Options "nosniff" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Permissions-Policy "geolocation=(self), camera=(self), microphone=()" always;

# CSP: allow Google Fonts (style + font files), Open-Meteo weather API.
add_header Content-Security-Policy "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src 'self' data:; font-src 'self' https://fonts.gstatic.com; connect-src 'self' https://api.open-meteo.com https://*.open-meteo.com; worker-src 'self'; manifest-src 'self'; frame-ancestors 'none';" always;
