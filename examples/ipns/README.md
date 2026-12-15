# IPNS website

The site builds independently of the Signal catalog. From the repository root, run `pnpm exec vite examples/ipns` for development or `pnpm exec vite build examples/ipns` to produce the static site. Publish the contents of `examples/ipns/dist/` together on an HTTPS host. Paths are relative so it can also live in a subdirectory.

The inquiry form prepares a draft in the visitor’s email app. The visitor sends it. The site stores no submissions. Change the recipient in the email link in `index.html` to update both the visible address and the form.

## Business information

- IPNS, LLC lists its [services](http://ipnsi.com/services.html), [equipment](http://ipnsi.com/products.html), [history and K–12 focus](http://ipnsi.com/aboutus.html), and [contact address](http://ipnsi.com/contactus.html).
- The [USAC service provider data](https://opendata.usac.org/d/idgd-8bpd) lists IPNS, LLC under SPIN 143027205 in Arnold, Missouri.

## Images and fonts

- `st-louis.webp` adapts [St Louis night expblend](https://commons.wikimedia.org/wiki/File:St_Louis_night_expblend.jpg) by Daniel Schwen. The crop, color grading, sky extension, and network artwork are distributed with the photograph under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Keep the attribution and license link with the image.
- The miniature skyline, service illustrations and school are original 3D renders. They illustrate the services and do not depict a client installation.
- The manufacturer marks identify equipment IPNS works with. Sources are [Cisco](https://commons.wikimedia.org/wiki/File:Cisco_logo_blue_2016.svg), [HP](https://commons.wikimedia.org/wiki/File:HP_logo_2025.svg), and [Extreme Networks](https://commons.wikimedia.org/wiki/File:Extreme_Networks_logo_-_new.png).
- The build includes the SIL Open Font License notices for Geist Sans and Source Code Pro.
