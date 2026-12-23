// The advisories carry hundreds of free-form tags. These helpers read a few dependable signals out of them, so the
// interface can offer a dozen clear choices. Nothing here changes an advisory: it is a view of the tags it already has.

/** The highest CVSS score named in the evidence, or null when the sources give no number. */
export function severity(evidence: string[]): number | null {
  const scores = evidence
    .filter((e) => /cvss/i.test(e))
    .map((e) => e.replace(/CVSS:?\s*v?[234]\.[01](?=\s|$|:|,)/gi, 'CVSS').match(/\b(10(?:\.0)?|\d\.\d)\b/)?.[1])
    .filter((s): s is string => Boolean(s))
    .map(Number);
  return scores.length ? Math.max(...scores) : null;
}

type Rule = { key: string; label: string; test: RegExp };

/** What the affected product is, for "runs on" filters. An advisory can be in several. */
export const AREAS: Rule[] = [
  { key: 'network', label: 'Network, firewall and VPN', test: /network|firewall|vpn|sd-wan|proxy|load balanc|dns|switch|router|remote access|application delivery|cdn|traffic server|ipsec|tunnel|sdn|snmp|big-ip|web gateway/i },
  { key: 'identity', label: 'Identity and access', test: /identity|authenticat|single sign|\bsso\b|saml|ldap|directory|oauth|access management|kerberos|password|credential|secrets|zero trust|keycloak/i },
  { key: 'ai', label: 'AI and agents', test: /\bai\b|machine learning|\bllm\b|\bmcp\b|agent|generative|gpu cluster|speech|text-to-speech/i },
  { key: 'cloud', label: 'Cloud and containers', test: /cloud|kubernetes|container|openshift|docker|virtuali[sz]|hypervisor|service mesh|webassembly|azure|aws|openstack|paas|saas/i },
  { key: 'os', label: 'Operating systems and browsers', test: /browser|chromium|operating system|windows|linux|macos|\bios\b|tvos|watchos|android|kernel|samba|driver/i },
  { key: 'web', label: 'Web apps and CMS', test: /web app|web framework|^web$|web server|web portal|web hosting|web services|content management|\bcms\b|wordpress|drupal|joomla|e-commerce|wiki|php|forum|control panel|laravel|application server|asp\.net|blog|publishing/i },
  { key: 'dev', label: 'Developer tools and CI/CD', test: /developer|ci\/cd|devops|gitops|build|source control|package|artifact|java|node\.js|python|typescript|runtime|librar|api|continuous|electron|elixir|erlang|\bgo\b|framework|code generation|dependency/i },
  { key: 'data', label: 'Databases and storage', test: /database|postgres|sql|redis|nosql|storage|\bnas\b|data platform|data integration|backup|memcached|cache|connection pooling|data grid|analytics|disaster recovery/i },
  { key: 'collab', label: 'Email and collaboration', test: /email|collaborat|messag|exchange|conferenc|unified comm|voice|voip|chat|groupware|help desk|ticket|itsm|note-taking|document|file sharing|file transfer|office|telephony|pbx|calendar/i },
  { key: 'industrial', label: 'Industrial and devices', test: /industrial|\bot\b|scada|plc|operational tech|building auto|energy|power grid|solar|refriger|embedded|iot|internet of things|firmware|critical infra|physical security|home auto|robot|printer|print manage|ups|video manage|gps|health|spacecraft|spaceflight|bmc|out-of-band/i },
  { key: 'security', label: 'Security tools', test: /security (operation|manage|console|platform|tool|monitor|orchestr)|siem|endpoint security|email security|vulnerability|intrusion|malware|threat|web application firewall|anti-spam|network traffic analysis/i },
  { key: 'enterprise', label: 'Enterprise software', test: /enterprise|marketing|financ|payment|\berp\b|\bcrm\b|customer relation|low-code|business|license manage|middleware|\bsap\b|automation platform|compliance|systems management|it management|asset management|monitoring/i },
];

/** What went wrong, for "weakness" filters. */
export const FAMILIES: Rule[] = [
  { key: 'injection', label: 'Injection', test: /injection|neutrali[sz]|delimiters|generation of code|format string|eval|template|expression language|argument|crlf|smuggling|encoding or escaping/i },
  { key: 'login', label: 'Broken authentication', test: /authentication|session|credential|password|spoof|login|token|hard-coded/i },
  { key: 'permission', label: 'Missing permission check', test: /authori[sz]ation|access control|privilege|permission|user-controlled key|idor|ownership/i },
  { key: 'memory', label: 'Memory safety', test: /overflow|use after free|out-of-bounds|memory|double free|type confusion|buffer|null pointer|race condition|uninitiali[sz]ed|integer/i },
  { key: 'deserialization', label: 'Unsafe deserialization', test: /deseriali[sz]ation|prototype pollution|unsafe reflection|object/i },
  { key: 'files', label: 'File and path handling', test: /path|traversal|file|upload|symlink|link following|directory|archive/i },
  { key: 'browser', label: 'Cross-site scripting and CSRF', test: /cross-site|xss|csrf|redirect|clickjack|origin/i },
  { key: 'ssrf', label: 'Server-side request forgery', test: /server-side request|ssrf|xml external|xxe/i },
  { key: 'crypto', label: 'Cryptography and trust', test: /certificate|cryptograph|signature|random|encrypt|integrity|authenticity|untrusted|trust|supply chain|malicious code/i },
  { key: 'validation', label: 'Input validation', test: /input validation|validation|sandbox|resource|denial|interpretation|exposure|disclosure|sensitive|configuration|default/i },
];

/** What the attacker ends up with, for the attack map. The first rule that fits wins, so the order matters. */
export const OUTCOMES: Rule[] = [
  { key: 'offline', label: 'Takes it offline', test: /denial of service|outage|crash|exhaustion|disruption|unavailab|\bdos\b/i },
  { key: 'user', label: 'Acts as a real user', test: /account|session|script execution|javascript|credential (theft|capture|phishing|guess)|identity theft|imperson|phishing|token|spoof|stream hijack|cross-site|csrf|user interface/i },
  { key: 'code', label: 'Runs their own code', test: /code execution|\brce\b|command|sql execution|function execution|tool execution|execution/i },
  { key: 'rights', label: 'Gains more rights', test: /privilege|\badmin|root access|elevat/i },
  { key: 'machine', label: 'Takes over the system', test: /compromise|takeover|escape|root|full (system|server)|hijack|heap corruption|memory corruption|supply chain/i },
  { key: 'change', label: 'Changes or deletes data', test: /tamper|write|upload|delet|modif|overwrite|creation|poison|manipulat|redirection|corrupt|integrity/i },
  { key: 'read', label: 'Reads private data', test: /disclos|expos|\bread\b|theft|leak|exfiltrat|data access|file access|interception|man-in-the-middle|filesystem|smuggling|internal service|reconnaissance/i },
  { key: 'control', label: 'Gets past a control', test: /bypass|unauthori[sz]ed|unauthenticated|access|weaken|evasion|abuse/i },
];

const sort = (tags: string[], rules: Rule[]) => rules.filter((r) => tags.some((t) => r.test.test(t))).map((r) => r.key);
export const areasOf = (technologies: string[]) => sort(technologies, AREAS);
export const familiesOf = (weaknesses: string[]) => sort(weaknesses, FAMILIES);

/** "Microsoft Exchange Server", not "Microsoft Microsoft Exchange Server". */
export function productName(vendor: string, product: string) {
  const first = vendor.split(/[\s,]/)[0].toLowerCase();
  return product.toLowerCase().includes(first) ? product : `${vendor} ${product}`;
}

/** The first tag that fits any group decides, because the advisories list the main one first. */
const main = (tags: string[], rules: Rule[]) => { for (const t of tags) { const r = rules.find((r) => r.test.test(t)); if (r) return r.key; } return undefined; };
/** One journey per advisory for the attack map: what is attacked, the way in, what the attacker gets. */
export function journeyOf(d: { technologies: string[]; weaknesses: string[]; impacts: string[] }): [string, string, string] | undefined {
  const a = main(d.technologies, AREAS), w = main(d.weaknesses, FAMILIES), o = main(d.impacts, OUTCOMES);
  return a && w && o ? [a, w, o] : undefined;
}
