# AI Navigator – Privacy Policy

**English** · [Português](#política-de-privacidade)

_Last updated: 2026-12-03_

AI Navigator is a free, open-source browser extension that lets you chat with an AI about the web page you are on. It has no server and no account, and it collects no analytics.

## What stays on your device

Your API keys, settings, chat history, and the progress of the request in flight are stored in your browser with `storage.local`. They are never sent to the developer of AI Navigator.

## What is sent, and to whom

Only when you send a message, AI Navigator sends the following to the **AI provider you configured** (Anthropic, OpenAI, Google, OpenRouter, or a custom endpoint such as a local Ollama):

- your message and the previous messages of the current chat;
- what you chose to attach with the Page, Forms, HTML, Actions, and Screenshot buttons: the page text, form fields and their current values, cleaned HTML, a list of page elements, and/or screenshots;
- the address (URL) and title of the page;
- the optional "My data" text and extra instructions you wrote in Settings;
- your API key, as an authentication header, to that provider only.

That data is handled under the provider's own terms and privacy policy. Choose a provider you trust, and use a local model if you do not want any data to leave your computer. AI Navigator does not read pages in the background: it only reads the page when you send a message or press a button.

## What the extension never does

- It does not send data to the developer or to any third party other than the provider you chose.
- It does not track you and has no analytics, ads, or remote code.
- It never fills password fields and never lists them as page elements.
- It does not click, type, or change a page unless you press the button on the action card.

## Permissions

`activeTab`, `scripting` and `tabs` read the current page and take screenshots when you ask; `storage` saves your settings locally; the provider hosts are used to call the AI APIs; optional access to all sites is requested only if you allow it.

## Deleting your data

Remove the extension to delete everything it stored. You can also clear the history in the History screen.

## Contact

Open an issue at https://github.com/natancabral/ai-navigator-extension-addon

---

# Política de Privacidade

_Última atualização: 03/12/2026_

O AI Navigator é uma extensão de navegador gratuita e open source que permite conversar com uma IA sobre a página em que você está. Não tem servidor, nem conta, e não coleta análises de uso.

## O que fica no seu dispositivo

Suas chaves de API, configurações, histórico de conversas e o progresso da requisição em andamento ficam salvos no seu navegador, em `storage.local`. Nada disso é enviado ao desenvolvedor do AI Navigator.

## O que é enviado, e para quem

Somente quando você envia uma mensagem, o AI Navigator envia o seguinte ao **provedor de IA que você configurou** (Anthropic, OpenAI, Google, OpenRouter ou um endpoint próprio, como um Ollama local):

- sua mensagem e as mensagens anteriores da conversa atual;
- o que você escolheu anexar com os botões Página, Formulários, HTML, Ações e Print: o texto da página, os campos de formulário e seus valores atuais, o HTML limpo, uma lista de elementos da página e/ou prints;
- o endereço (URL) e o título da página;
- o texto opcional "Meus dados" e as instruções extras que você escreveu nas Configurações;
- sua chave de API, como cabeçalho de autenticação, somente para esse provedor.

Esses dados seguem os termos e a política de privacidade do próprio provedor. Escolha um provedor em que você confie e use um modelo local se não quiser que nada saia do seu computador. O AI Navigator não lê páginas em segundo plano: ele só lê a página quando você envia uma mensagem ou clica em um botão.

## O que a extensão nunca faz

- Não envia dados ao desenvolvedor nem a terceiros além do provedor que você escolheu.
- Não rastreia você e não tem análises de uso, anúncios nem código remoto.
- Nunca preenche campos de senha nem os lista como elementos da página.
- Não clica, digita nem altera a página sem você clicar no botão do cartão de ação.

## Permissões

`activeTab`, `scripting` e `tabs` leem a página atual e tiram prints quando você pede; `storage` salva suas configurações localmente; os hosts dos provedores são usados para chamar as APIs de IA; o acesso opcional a todos os sites só é pedido se você permitir.

## Apagar seus dados

Remova a extensão para apagar tudo o que ela guardou. Você também pode limpar o histórico na tela Histórico.

## Contato

Abra uma issue em https://github.com/natancabral/ai-navigator-extension-addon
