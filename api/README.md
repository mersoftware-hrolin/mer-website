# MER Software contact form API

`contact.php` is a server-only PHP endpoint for Microsoft Graph `sendMail`.

Configure these server environment variables on Natro:

- `GRAPH_TENANT_ID=531d5ffb-3bde-44dd-8bc8-713ee26d8ce0`
- `GRAPH_CLIENT_ID=0e85d0b5-8474-44dd-98ad-be749c4a46b2`
- `GRAPH_CLIENT_SECRET`
- `GRAPH_SENDER` (defaults to `info@mersoftware.com.tr`)
- `CONTACT_ALLOWED_ORIGINS=https://www.mersoftware.com.tr,https://mersoftware.com.tr`

The recipient is fixed to `info@mersoftware.com.tr`.

The Microsoft Entra application needs application permission `Mail.Send` and tenant admin consent. Use a server-protected environment variable for `GRAPH_CLIENT_SECRET`; never put it in Eleventy, JavaScript, HTML, or repository source.

Deploy the generated `_site` and `api/contact.php` together on a PHP-capable Natro host. Set `site.formEndpoint` to the live endpoint path, for example `/api/contact.php`.
