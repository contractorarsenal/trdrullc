// POST /api/support: checks a support message on the server and emails it to the support address
// with Cloudflare's send_email binding. Until the binding, SUPPORT_FROM and SUPPORT_TO are all set
// it answers 501, and the form on the page sends through Web3Forms as before.
const EMAIL = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]{2,}$/;
const HANDLE = /^(?!.*\.\.)[A-Za-z0-9._]{1,30}$/;
const TOPICS = ["Cancel Starter Access", "Free class redemption"];

const reply = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

// "@Name", "name" and a pasted profile link all become "@name"
export function instagramHandle(value) {
  const name = value
    .trim()
    .replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, "")
    .replace(/[/?#].*$/, "")
    .replace(/^@+/, "");
  return HANDLE.test(name) ? "@" + name.toLowerCase() : "";
}

export function checkMessage(form) {
  const text = (key) => String(form.get(key) || "").trim();
  const data = {
    name: text("name").replace(/[\r\n]+/g, " "),
    email: text("email"),
    instagram: instagramHandle(text("instagram_username")),
    message: text("message"),
    topic: TOPICS.includes(text("help_topic")) ? text("help_topic") : "",
  };
  const errors = [];
  if (data.name.length < 2 || data.name.length > 100) errors.push("name");
  if (data.email.length > 200 || !EMAIL.test(data.email)) errors.push("email");
  if (!data.instagram) errors.push("instagram_username");
  if (data.message.length < 2 || data.message.length > 4000) errors.push("message");
  return { data, errors };
}

export async function handleSupport(request, env) {
  if (request.method !== "POST") return reply(405, { success: false });
  const origin = request.headers.get("Origin");
  if (origin && origin !== new URL(request.url).origin) return reply(403, { success: false });
  if (!env.SUPPORT_EMAIL || !env.SUPPORT_FROM || !env.SUPPORT_TO) return reply(501, { success: false });
  if (Number(request.headers.get("Content-Length") || 0) > 20000) return reply(413, { success: false });

  let form;
  try {
    form = await request.formData();
  } catch (err) {
    return reply(400, { success: false });
  }
  if (form.get("botcheck")) return reply(200, { success: true }); // a bot filled the hidden box
  const { data, errors } = checkMessage(form);
  if (errors.length) return reply(422, { success: false, errors });

  try {
    await env.SUPPORT_EMAIL.send({
      to: env.SUPPORT_TO,
      from: env.SUPPORT_FROM,
      replyTo: data.email,
      subject: data.topic ? `Trader U Support: ${data.topic}` : "New Trader U Support Message",
      text: `Name: ${data.name}\nEmail: ${data.email}\nInstagram: ${data.instagram}\nTopic: ${data.topic || "General"}\n\n${data.message}\n`,
    });
  } catch (err) {
    console.error("support email failed", err && err.code);
    return reply(502, { success: false });
  }
  return reply(200, { success: true });
}
