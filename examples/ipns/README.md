# IPNS website

The site builds independently of the Signal catalog. From the repository root, run `pnpm exec vite examples/ipns` for development or `pnpm exec vite build examples/ipns` to produce the static site. Publish the contents of `examples/ipns/dist/` together on an HTTPS host. Paths are relative so it can also live in a subdirectory.

The inquiry form prepares a draft in the visitor’s email app. The visitor sends it. The site stores no submissions. Change the recipient in the email link in `index.html` to update both the visible address and the form.

## Business information

- IPNS, LLC lists its [services](http://ipnsi.com/services.html), [equipment](http://ipnsi.com/products.html), [history and K–12 focus](http://ipnsi.com/aboutus.html), and [contact address](http://ipnsi.com/contactus.html).
- The [USAC service provider data](https://opendata.usac.org/d/idgd-8bpd) lists IPNS, LLC under SPIN 143027205 in Arnold, Missouri.

## Images and fonts

- `st-louis.webp` adapts [St Louis night expblend](https://commons.wikimedia.org/wiki/File:St_Louis_night_expblend.jpg) by Daniel Schwen. The crop, color grading, sky extension, and network artwork are distributed with the photograph under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Keep the attribution and license link with the image.
- `network.webp` is a color-adjusted [patch panel photograph](https://images.unsplash.com/photo-1544197150-b99a580bb7a8) from [Unsplash](https://unsplash.com/license).
- The build includes the SIL Open Font License notices for Geist Sans and Source Code Pro.
