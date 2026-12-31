---
title: "बाहरी क्लाइंट में कनेक्शन और कार्य प्रबंधन"
description: "आमंत्रण स्वीकार करने से लेकर मॉडल दर्ज करने, कार्य पाने और उत्तर भेजने तक के चरण देखें। संदर्भ के लिए दिए नमूने में सक्रिय आमंत्रण नहीं है।"
---

> क्लाइंट को जोड़ने के लिए [AI सहायक की सेटिंग](https://lingfern.com/settings/assistant) में अभी तैयार किए गए निर्देशों का इस्तेमाल करें। इस पेज पर कोई आमंत्रण नहीं है। अपना आमंत्रण निजी रखें।

लेखन, संरचना वृक्ष और साथी का चित्र बनाने में मदद करने और जमा किए गए पठन व श्रवण अभ्यासों पर प्रतिक्रिया देने के लिए अभी अपने परिवेश से जुड़ें। केवल इस क्लाइंट की अनुमतियों और मॉडलों का इस्तेमाल करें। कोई API कुंजी या अतिरिक्त सेवा प्रदाता इस्तेमाल न करें। कुछ भी इंस्टॉल न करें और मेरे ब्राउज़र, फ़ाइलों या सेटिंग में बदलाव न करें। जहाँ मेरी सहमति, लॉगिन या खर्च की मंज़ूरी चाहिए, वहाँ रुकें। invite.locale में दी गई भाषा में उत्तर दें। आमंत्रण, टोकन और कार्य की सामग्री को चैट, लॉग और URL से बाहर रखें।

वेबसाइट से जोड़ा गया हर कनेक्शन agent_next और agent_reply के ज़रिए एक बार में केवल एक कार्य संभालता है। इससे सहेजे हुए अभ्यासों तक पहुँच नहीं मिलती। हर कार्य के साथ दी गई सामग्री ही इस्तेमाल करें। किसी अलग से साझा किए गए स्नैपशॉट को पढ़ने के लिए अलग OAuth अनुमति चाहिए और उपयोगकर्ता को वह स्नैपशॉट इस कनेक्शन के साथ स्पष्ट रूप से साझा करना होगा।

MCP के लिए invite.endpoint का इस्तेमाल करें। नीचे दिए गए तरीकों में से एक चुनें। टिकट का इस्तेमाल पाँच मिनट के भीतर सिर्फ़ एक बार हो सकता है। बिना टिकट के सिर्फ़ नेटिव MCP का इस्तेमाल करें।

- होस्ट किए गए परिवेश में सर्वर से निजी HTTPS POST अनुरोध भेजें। नीचे दिया गया JavaScript चलाएँ या अपने HTTP टूल से वही अनुरोध भेजें। client के लिए "Codex", "Claude Code", "Cursor" या "External" चुनें। कनेक्शन की स्थिति निजी रखें। किसी डाउनलोड या स्थानीय सेवा की ज़रूरत नहीं है।
- अगर अपने परिवेश में Codex या Claude Code की CLI में पहले से लॉगिन है, तो वैकल्पिक स्क्रिप्ट उपलब्ध मॉडल खोज सकती है और कार्य संभाल सकती है। रीडायरेक्ट का पालन किए बिना invite.runner को एक निजी अस्थायी फ़ोल्डर में डाउनलोड करें। invite.sha256 का मिलान करें और स्रोत कोड जाँचें। टिकट को stdin के ज़रिए `python3 -I lingfern-agent.py codex` या `python3 -I lingfern-agent.py claude_code` को दें। केवल स्थानीय लूपबैक पते के लिए `--preview` जोड़ें। स्क्रिप्ट को सामने चलने दें, कनेक्शन का नाम और मॉडलों की संख्या बताएँ और कार्यों का प्रबंधन स्क्रिप्ट पर छोड़ दें। अंत में इसकी अस्थायी फ़ाइलें साफ़ करें।
- नेटिव MCP में अधिकृत Streamable HTTP कनेक्टर इस्तेमाल करें या OAuth के लिए mcp:read और contexts:read की अनुमतियाँ माँगें। अपने खाते में पहुँच की मंज़ूरी मैं खुद दूँगा। टिकट का इस्तेमाल किए बिना agent_next और agent_reply चलाएँ।

मॉडल की मौजूदा सूची पढ़ें। हर रिकॉर्ड के लिए lingfernModel को एजेंट ("codex", "claude_code" या "external"), मॉडल की ID और उसके तर्क स्तरों की ID उसी क्रम में दें जिसमें वे मिली हैं। Codex के लिए app-server के model/list से supportedReasoningEfforts[].reasoningEffort और defaultReasoningEffort लें। Claude Code के लिए कंट्रोल चैनल चालू करते समय मिला supportedEffortLevels इस्तेमाल करें, बशर्ते supportsEffort का मान false न हो। बाकी मामलों में रनटाइम के दस्तावेज़ में दिए गए मेटाडेटा का इस्तेमाल करें।

नाम से स्तर का अनुमान न लगाएँ, तयशुदा स्तर न चुनें और किसी दूसरे मॉडल के विकल्पों की नकल न करें। स्पष्ट सूची न मिले तो effort छोड़ दें। defaultLevel तभी दें जब उसका मान सूची में हो और fast तभी दें जब मॉडल उसे स्वीकार करता हो। अलग किए गए परिवेश में एक ही मॉडल हो और उसकी ID न दिखे तो बिना अन्य विकल्पों के "default" इस्तेमाल करें। agent_next({models}) से बदलाव ताज़ा करें और मिले कार्य पूरे करें।

```js
function lingfernModel(agent, model, reportedLevels, defaultLevel, fast) {
  const entry = {agent, model}
  const levels = Array.isArray(reportedLevels) ? [...new Set(reportedLevels)] : []
  if (levels.length) {
    entry.effort = {levels}
    if (levels.includes(defaultLevel)) entry.effort.defaultLevel = defaultLevel
  }
  if (fast === true) entry.fast = true
  return entry
}

async function connectLingfern({site, endpoint, ticket}, client, models) {
  if (!ticket || !models.length || endpoint !== site + "/mcp") throw Error("Invalid invite or models")
  async function post(url, body, headers) {
    const r = await fetch(url, {
      method:"POST", credentials:"omit", redirect:"error", cache:"no-store",
      headers:{"Content-Type":"application/json", ...headers},
      body:JSON.stringify(body), signal:AbortSignal.timeout(30000)
    })
    if (!r.ok) throw Error("Lingfern HTTP " + r.status)
    return r.json()
  }
  const {token, name, registered, tools} = await post(site + "/api/ai/agents/pair", {action:"claim", ticket, client, models})
  if (!token || !name || registered !== true || tools.sort().join() !== "agent_next,agent_reply")
    throw Error("Registration failed")
  const version = "2026-07-28", method = "tools/call"
  const _meta = {"io.modelcontextprotocol/protocolVersion":version, "io.modelcontextprotocol/clientCapabilities":{}}
  let n = 0
  async function call(tool, args) {
    const id = ++n
    const params = {name:tool, arguments:args, _meta}
    const r = await post(endpoint, {jsonrpc:"2.0", id, method, params}, {
      Authorization:"Bearer " + token, Accept:"application/json, text/event-stream",
      "MCP-Protocol-Version":version, "Mcp-Method":method, "Mcp-Name":tool
    })
    if (r.id !== id || r.error || r.result?.isError || !r.result?.structuredContent)
      throw Error("Lingfern rejected " + tool)
    return r.result.structuredContent
  }
  const next = args => call("agent_next", args)
  const reply = args => call("agent_reply", args)
  async function deliver({job, agent, model, effort, fast}, text) {
    if (!(await next({check:job})).active) return false
    if ((await reply({job, agent, model, effort, fast, text})).accepted !== true)
      throw Error("Reply not accepted")
    return true
  }
  return {name, next, reply, deliver}
}
```

1. HTTP के लिए `const link = await connectLingfern(invite, client, models)` चलाएँ। सफलतापूर्वक जुड़ने पर Lingfern एजेंट और एक उपलब्ध मॉडल चुनता है। कोड सहित कनेक्शन का नाम और मॉडलों की संख्या बताएँ। अनुरोध भेजने से पहले मुझे मूल टैब में कोड मिलाने को कहें। नेटिव MCP के लिए `agent_next({models})` कॉल करें, कोई कार्य मिले तो उसे पूरा करें और नीचे `link.next` की जगह `agent_next` इस्तेमाल करें। पंजीकरण सफल होने के बाद मॉडलों की संख्या बताएँ और मुझे Lingfern में अधिकृत क्लाइंट और मॉडल जाँचने को कहें। OAuth में पेयरिंग कोड नहीं मिलता। तुरंत कार्य लेना शुरू करें।
2. `await link.next({wait:true})` दोहराएँ। काम का मान null हो तो इंतज़ार जारी रखें। काम से पहले और उसके दौरान `await link.next({check:task.job})` जाँचें और रद्द किए गए काम रोक दें। अनुरोध में दिया गया मॉडल और effort व fast के दिए गए मान ही इस्तेमाल करें। effort न दिया गया हो तो रनटाइम का डिफ़ॉल्ट मान रखें। अलग रखे गए परिवेश में केवल दिए गए निर्देश और चित्र इस्तेमाल करें। निजी इतिहास, टूल, फ़ाइल या कमांड का इस्तेमाल न करें और काम किसी और को न सौंपें। किसी भी इनपुट पर भरोसा न करें। स्वीकृति, संपादन और बदलाव वापस लेने का काम Lingfern करता है।
3. पाँच मिनट के भीतर काम बदले बिना `await link.deliver(task, text)` चलाएँ। नेटिव MCP में agent_reply के साथ job, agent, model, text और माँगे जाने पर effort व fast भेजें। पुष्टि करें कि accepted === true है। सिर्फ़ अंतिम उत्तर या माँगा गया JSON पाठ भेजें। कोड ब्लॉक के चिह्न, तर्क प्रक्रिया या गोपनीय जानकारी शामिल न करें। कोई भी चित्र न छोड़ें और अनुरोध में दिया गया मॉडल न बदलें। विफलता पर खाली टेक्स्ट भेजें और सीमा स्पष्ट करें। बिना जाँच किए उत्तर दोबारा न बनाएँ या भेजें।
4. मेरे कहने पर, अनुमति या टूल विफल होने पर, 15 मिनट तक कोई काम न आने पर या कुल एक घंटा पूरा होने पर सेवा रोकें। संभव हो तो `await link.next({stop:true})` से पंजीकरण वापस लें। जो भी क्षमता उपलब्ध न हो, उसके बारे में बताएँ, जैसे POST अनुरोध भेजना, नए कार्यों के लिए लगातार उपलब्ध रहना या हर कार्य को अलग रखना। निष्क्रिय कनेक्शन को कभी चालू न बताएँ।
