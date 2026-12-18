/**
 * City lights for sd-globe: the 640 most populous places in Natural Earth
 * 1:50m populated places (public domain, https://www.naturalearthdata.com),
 * largest first.
 *
 * Regenerate: node scripts/build-globe-features.mjs <boundary_lines_land.geojson> <populated_places.geojson>
 *
 * Five bytes per city: lat and lon in hundredths of a degree (int16,
 * little-endian), then a weight byte: log population scaled from
 * 422,072 (0) to 35,676,000 (255), raised to the power
 * 0.477 so the 76 largest weigh at least 0.72. One base64 string.
 */
export const CITY_COUNT = 640;
export const CITIES = "8Q2XNv/rDxrj7ZgHR9ntbgd2HO3M9snt7TMLKx7oMgxvL+bKCIAi5UUJUSPhfPIw6eFHDdbR4LcJKxrfvQs1DN8M9x3v3pMN6jTdmQ93Ldy1BUIv3McVsQ7bDxBVC9kXE+kA2a0OnDHYhQJTAdeX/bsp1lcQud3WCwlELNUeFPT/1Ev75+HS7w0WFNFP/vsF0cwBD+PRzwiULNDyC6MszrcImizOSQ/ILc4dBVwfzsgJfS/NEQVMHsxfBUMnzFQMCx3LjQujKcrMBqgeynUGdB/G7/Jl5MYTCqngxTn42O7FyA+P/sWgD6PixP8IWhzENgStKcMSEfrgwoEAkSjCjPwrBcIGDVcRwSsQ2gDA0gws2r9VEDkwvxcGtQy/PQfZHL7A8g47vmoX1wu9uQjcI70BCW4svTcNCN+9iRA95L2gCUUSvaYLwtq9OAhZKbwyD+vhvBMIo9e6OvGhOLowDLMLuvsLpyi6iRCM37mPBpAluWQNiSq5Q/QA7LhICHQctxQCbP621vlI7baZD9YMtgcKz9i1hQxmLrXGEUHjtWIKsCm12fxc8rXfEXkxtIn+7vC0HRE1IrQaDTnUtO/6+PCztg1lMrPBDi7Qs8f18wqyhBQ8BbJdDjEBsV4Q4ASxPg8fMbF0AnrisXwNBhuw1w5FCbC8DXs1sMDyMwewIxH2MK8gDQb9rzQPgy+vVgpgH6+wBFQDr4gMlQ2uiAMeD64S9rzsrpUSNtCuYA4dLq5oCFIPrYD/YQ6t0QvxLq0aBNzlrcMRmAOsywkcKKxY/VcPrIQKnR2s0gw60qzMDvYrrJITZAOrGQ4BL6sr/QssqyAPbfyqVA6zLaogDfEyqg73mu2q1wj7LqknDoUOqVb0GgyptBPrC6h+CpsfqJQNZiynbwkkL6fiAokBp5IRk9unMAqaLqcECyEsp8AFLPmnBA+bCqYWDosopqQOeDGm1BA2N6aNCSAupSL/yOClHQIxJ6U0ByvmpSsORRekFg0uDqRFCOUepOsPMy+k3Q64LKNgDvoDo9QSZAajIRFvMaMaBrAMo0n9BSqjNAtELaLyCiEvousKyt+hQBPoz6GGD/3WoYAUQP+hWg8S4qBUAR7ioPQPkAWg9Q4WN6DmFB//oBgPwNyfcQek2Z/ZDCYFnyMQERufCQnT358GDHUpn2//EO2e6ghQKp4DCkEhnjcHsuSeoA3tLZ7ID3oTnSsC6v+dqQ5sL51mAYkmnRH5TeedZA3GLZ20DTkunTEEAuSceQu+EpxvDbwznOEP5iqccQzQLZzgCKIdm3j5vuybAAZEEZs+B77jmyMIrCmaJA2yLZrkDPUrmVwRMgqZrAt7L5mWAcsDmDMQFuCYyBEU0Jgf9nzpl0f1xzuXOw3fDZfLD8DglyUO/tKWrw0HNZYOFcQKlkgEyOKW/wNy5ZXrFOgDlLcIlhyUyv6Q6JTW/usolFYM/i6UVA0u0pTcE7EBlBUJPR6U8g+eK5RpFDQIk0sNVP2T6/9W4ZOd+I8Sk0wEDx6TMhLUMJOOEnQHkpIOZ9CSmxH/ApE6DB4vkRUMox2RfxJvMJEQEAYwkUwPAt+RSg64LJHGDDIUkYMBfwSQEg+N0JAhCZMtkJ0KeR6Pjvlh5Y9ICB4rj40D8QKPCvkgDI/sCPwijrIMRNKOngdl5I6F80Atje0GiiCNzAvpG43qA8YdjZAM+hyNYvIP6o0aEWUEjPEE4PyMuQOo+oy0D1sLjEMIRtiM0AfSHIuFC4XZi0cPC9uLMg7GMYuOCwkpi4ME+yiLuglSLouIEykOi+oJtRqLvPPu5otlAnoAi78Msi2L4QkhFIs9Abonit31uwyKHAToAorKDPrZir0NkzGKhw9X3opbBSjdiuER4wGKIAC6DInhDhYSiVgUqwGJxwITMYnpEBkCiVQLWh6JSwztKIhI/SIriBwLMx6IfxVoIIjREKjdiF8Ijg+I2wmYFYib8UREiFb++AWHcPu8CoflCWwghyMLNuCHMgs9Hob29QcLhkEJ+iGG+/kMC4YzDtoQhTUWrBeFSQ3xG4XnCKwhhZUIiCWFmf04CYTgA4QehHQOzA2EDgk7H4TiAyffhIED7+CEARYwEYSDEHcuhM0ShQSDHg1/LoMvFxIHg/79py6DtwioG4NMCcIhgg0SZgKCkwuJFIKEDWApgWQK8yiBnQ6q/YFcDD8dgQv4QPCA7RALHoAh803ogPIJ+B+AegIyAn8+/Avyf60QGwl/jAzWB3/+DUjhfpETpgV+0wvS2X7UFVf+ftUEZ/99W/IkNn2+EW7iff0Jmtd9Ug05HX3IFJcTfXQGfx99exWsHH3XCAcrfIIXvQl8xxUwE3zGB2wde/QTcNN7ghJXA3uyD2MRe8QMlip7BfsoBnvPALgRe00QfxF7ghH/B3tKCM8fe4wVABh6vv088noQD90aesAV6AR6uA3Y3Hp7DAkOeNYUj/146xSq03jnBqYdeHQSgw948BKsDXhODsEneGUONOJ4yRM0AXghCVUheHcCyPt3Bf+17ndzFOsBd2oMwQ13tgWj3HY69QztdrvyAAp2SxLrMnbhAb0CdhYQaON2ZxXkFXbAEDDhdoAK+yt2kgl2D3VODQz+df4ElRF10Am7JnVGBkkqdagW+RV1OAwIE3VFCoUcdKkIjNh0KRL/C3QHD4MpdLwE4QV0wBLHDnTZCxngdOAJFCt0BxNiEXQ4CtkjdAAM/h1zPwqKHnPuD0fUc7IRKTNyMQj+3HLKCnksclIDDx5yZQSZHXItA6gBcTkEvR5xYwLlMHEcDofacYIF7t1xBgcD4nG5B4wlcOIVRiRwiATbEG+/BE3eb8wOrwxvSAXTAG+rDr/hbwP+Su9uPQrfMW62DVjWbqEEJAVtJRC+B23UClMhbSjzHuVtAAZYHW2d8XfjbRAEgOJtzwTyHW3BDOTSbbgSwyltChHDL2xs/oEPbBwQf9psIQ4a3mzlENv+bEwI4x9sjwSKHmxbDOD8bOwLrRJr4f0fKWvlDjcFax4Uvf5rPf++C2u2CMXZaz4MhR1qoP80J2oX8wbkagMPLR5qChGRAGnrB4chaTUUVw9pJhT7EWnAECIdaWgXMwRotQFAB2goAkACaIf1huZo5g/wCGhPA9T6aNYJnx1oegsuLGiVDK/UZ5b5D+RnCARmMGeGCZwiZrMJDtZmbQ/Y/2br+RfqZuUKfh5m4vz9K2Z3E2MJZoURxP9m8w3C/2UxC4/WZccMPB1k2w3o2WREC8MeZFMIVsJkuAvU3GQqDZQcYwP4qupjCgU9HWO0ArAvY84LLhpi1Pwi4WKz/cAIYoAC/ABhjhPMB2HdEK7hYQUHFChhagxl1mFRBTQRYIYG/hxgRQOK52A/FmoJXxEHwvlfPBVIB1+OEaTbXzkJ4xZfGgUMAl7TDs4WXuQRQAZdsAleLF2VBvjYXFkMqRlcfw8mGlwf+CoLWiERLgdahQLuAlldEkYLWaYO5AVXgAxSEVbREEHiViP+pARVDQ4431XvD0IcVJYRPA9UWRF9A1SK+jINUzkV6RJTCf5dB1J8EwvaUUwSK+RQNgydDFB9BzIeUP0FNQ9Q8RNfBU9bDjfRTyAQMg5OCgrBDE6CFpMPTTQOlAJNs/7CLE2PCT0VTdsNVxFM1xS3IExeC6nUSx/4dhZLUQ75NUvZEIczSnAUuShK1fmrDUn/B40hSbsQiCRJ7RLINEh+B3DaSDQA2glIJwCyA0jLBUDcSJkAGStHrAhbLEYBAwn+RkAKwhNFnvgk7UXT9nXtRSjxgulE0wdi4kQM/UsrRLv3Ue1DOhSHFUMWC0cOQiYRxx9BXBXkCUFFCBXeQSvzTjtA/xQHIkAcCurZQBEWMiE/OQ3dMz9PE2wAP6wGPdo+QvifDT6YDfQSPQj18Ts90xEY0D1WFYQPO1IWmRk7KwI8JTpS9nLmOcYUlBE5uAu3DDhsD60dOFEMdQ032xW+/jdsDggDNxcIFR43GxLFEjcPEJcGNgMAD+w1aBBfCDQE/90MNC4PEdc00Q4YKDSqB4oOMqbzS+gyYhFuBDK1C0seMccGAh4wN/vH8DCLBp3bMGkNSRgveAw9FS68AzcRLp4VoSEuiBAwGymrEEUIKaD0PwoooAr7FSiJ/mPjJlYONhom4xZnEyZ8E5AcI1QVrP0iawYZLyGt8zzlIIP/oy0fVAL3Ax8sCXwrHfoSBwMbCQPH4xtxEmH/GqIDOwUZzAy9MhheFQIIGL8KIdkXE/VxChXOFHMND88SsAYJ5gtm3AA=";

const RAD = Math.PI / 180;

/**
 * x, y, z on the unit sphere and a weight in [0, 1] per city, largest first.
 * Throws when the bytes do not hold CITY_COUNT cities or a city falls off
 * the globe.
 */
export function decodeCities(data = CITIES) {
  const raw = atob(data);
  if (raw.length !== CITY_COUNT * 5) throw new Error(`cities: ${raw.length} bytes for ${CITY_COUNT} cities`);
  const int16 = (at) => {
    const n = raw.charCodeAt(at) | (raw.charCodeAt(at + 1) << 8);
    return n > 0x7fff ? n - 0x10000 : n;
  };
  const out = new Float32Array(CITY_COUNT * 4);
  for (let k = 0; k < CITY_COUNT; k++) {
    const lat = int16(k * 5) / 100, lon = int16(k * 5 + 2) / 100;
    if (Math.abs(lat) > 90 || Math.abs(lon) > 180) throw new Error(`cities: city ${k} at ${lat},${lon} is off the globe`);
    const la = lat * RAD, lo = lon * RAD, c = Math.cos(la);
    out.set([c * Math.cos(lo), Math.sin(la), c * Math.sin(lo), raw.charCodeAt(k * 5 + 4) / 255], k * 4);
  }
  return out;
}
