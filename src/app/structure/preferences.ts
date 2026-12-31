import { useEffect, useState } from 'react';
import { liveQuery } from 'dexie';
import { emptyPreferences, readPreferences, type TreePreferences } from '../../data/treePreferences';
import { presetOf, type Mode, type TreeTheory } from '../../shared/tree-theory';

const syntaxNames = {traditional:'PSG',xbar:'X-bar',gb:'GB',minimalist:'MP'};
export const frameworkLabels: Record<TreeTheory['framework'],string> = {
  traditional:'Phrase Structure Grammar',xbar:'X-bar',gb:'Government and Binding',minimalist:'Minimalist Program',
  morpheme:'Morpheme-based',lexeme:'Lexeme-based',arrangement:'Item and Arrangement',process:'Item and Process',
  paradigm:'Word and Paradigm',distributed:'Distributed Morphology',
};
export function useTreePreferences(profileId:string,mode:Mode) {
  const key = profileId + '/' + mode;
  const [loaded,setLoaded] = useState<{key:string;value:TreePreferences;failed?:boolean}>();
  useEffect(() => {
    if (!profileId) return;
    const sub = liveQuery(() => readPreferences(profileId,mode)).subscribe({
      next:value => setLoaded({key,value}),error:() => setLoaded({key,value:emptyPreferences,failed:true}),
    });
    return () => sub.unsubscribe();
  },[profileId,mode,key]);
  return {prefs:loaded?.key === key ? loaded.value : emptyPreferences,ready:loaded?.key === key,failed:loaded?.key === key && loaded.failed};
}
export function presetLabel(preset:TreeTheory) {
  if (preset.mode === 'morphology') return frameworkLabels[preset.framework];
  if (preset.lexical) return 'BPS';
  return [(preset.framework === 'gb' || preset.framework === 'minimalist') && syntaxNames[preset.framework],
    preset.dp ? 'DP' : 'NP',preset.littleV && 'vP',preset.clause,
    preset.cp === 'root' ? 'CP' : preset.cp === 'embedded' && '(CP)'].filter(Boolean).join(' ');
}
export function theoryLabel(theory:TreeTheory) {
  const preset = presetOf(theory);
  if (theory.mode === 'morphology') return frameworkLabels[theory.framework];
  if (preset === 'basic') return 'PSG';
  if (preset === 'intro') return 'PSG (CP)';
  if (preset === 'gb') return 'GB';
  if (preset === 'bare') return 'BPS';
  if (preset === 'minimalist') return 'MP';
  return [syntaxNames[theory.framework],theory.dp && 'DP',
    theory.clause !== 'S' && theory.clause,theory.cp === 'root' && 'CP',theory.littleV && 'vP'].filter(Boolean).join(' ');
}
