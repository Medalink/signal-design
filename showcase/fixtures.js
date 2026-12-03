/**
 * Worst-case demo data (issue #86). Realistic bad input for the data-heavy
 * pages: names and emails a real service can receive, missing fields, small
 * and large counts, empty lists, and text outside Latin script. The scorecard
 * renders it when the page URL asks for it — `?data=worst`, which
 * `pnpm ux -- --data worst` sets — so overflow and clipping land in the
 * scorecard instead of hiding behind demo data that always fits.
 */

/** The page URL asked for the worst-case fixture. */
export function worstData() {
  return new URLSearchParams(location.search).get("data") === "worst";
}

export const WORST = {
  names: ["A", "李", "Aleksandra Wiśniewska-Kowalczyk", "Björn Ólafsdóttir-Þórðarson", "Jacques Saint-Estève de la Roche"],
  emails: ["aleksandra.wisniewska-kowalczyk@infrastructure-monitoring-platform.example.com", "bjorn.olafsdottir.thordarson+alerts@very-long-organisation-domain.example.org"],
  nonLatin: ["部署已达到资源限制，需要扩容才能继续部署", "فشل الاتصال بخادم قاعدة البيانات بعد إعادة المحاولة ثلاث مرات", "デプロイがリソース制限に達したため、続行するにはスケールアップが必要です", "🔥🦊 deploy failed — リソース不足 🚨"],
  unbreakable: ["error_id_7f3a9c21b8e4d5f6a0c2e9d1b4f8a7c3e6d9f2b5a8c1e4d7f0a3b6c9d2e5f8a1b4"],
  counts: [0, 1, 1284],
  avatars: [null, "", "AL"],
};
