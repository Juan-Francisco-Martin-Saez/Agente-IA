class ChatMain extends HTMLElement {

  constructor() {
    super();
    this.shadow = this.attachShadow({ mode: "open" });
    this.shadow.innerHTML = /* html */`
      
      <style>
        :host {
          display: flex;
          flex-direction: column;
          flex: 1 1 auto;
          width: auto;
          min-width: 0;
          height: 100%;
          min-height: 0;
          overflow: hidden;
          box-sizing: border-box;
          position: relative;
        }

        /* Antes de la primera consulta: barra centrada y visible. */
        ::slotted([slot="input"]:not([has-messages])) {
          position: absolute;
          top: 50%;
          left: 0;
          right: 0;
          width: 100%;
          transform: translateY(-50%);
          z-index: 3;
        }

        /* Durante la conversación: barra en flujo, fuera del scroll. */
        ::slotted([slot="input"][has-messages]) {
          position: relative;
          top: auto;
          bottom: auto;
          left: auto;
          right: auto;
          transform: none;
          flex: 0 0 auto;
          min-width: 0;
          margin-top: 12px;
          margin-bottom: 0;
          z-index: 3;
        }

        ::slotted([slot="conversation"]) {
          flex: 1 1 auto;
          min-height: 0;
          min-width: 0;
        }
      </style>

      <slot name="header"></slot>
      <slot name="conversation"></slot>
      <slot name="input"></slot>
    `;

  }

}

customElements.define("chat-main", ChatMain);