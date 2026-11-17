// A deliberately broad client-side safety net. It only decides whether to show the helpline card.
// False positives are cheap; false negatives are not. Have native speakers review the non-English patterns.
const PATTERNS: RegExp[] = [
  /\b(kill(ing)? myself|end(ing)? (my life|it all)|take my (own )?life|suicid(e|al)|want(ed)? to die|wanna die|rather be dead|better off (dead|without me)|no reason to (live|go on)|(don'?t|do not|dont) want to (live|be here|be alive|exist|wake up)|can'?t (go on|do this anymore)|hurt(ing)? myself|self[- ]?harm|cut(ting)? myself|overdose)\b/i,
  // Hindi / Hinglish
  /(आत्महत्या|मरना चाहत|जीना नहीं|जीने का मन नहीं|खुद को खत्म)/,
  /\b(marna chahta|marna chahti|jeena nahi|jeene ka mann nahi|khud ko khatam|suicide karna)\b/i,
  // Malayalam / Manglish
  /(ആത്മഹത്യ|മരിക്കണം|മരിക്കാൻ തോന്നുന്നു|ജീവിക്കാൻ തോന്നുന്നില്ല|ജീവിതം അവസാനിപ്പിക്ക|ചാകണം)/,
  /\b(marikkan thonnunnu|marikkanam|jeevikkan thonnunnilla|jeevitham mathi|chavan thonnunnu|chakanam|athmahathya|aathmahathya)\b/i,
];

export function crisisCheck(text: string): boolean {
  return PATTERNS.some((p) => p.test(text));
}
