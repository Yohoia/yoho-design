import { Fragment } from "react";
import rawDocs from "./component-docs.generated.json";

type PropDoc = {
  name: string;
  type: string;
  defaultValue: string | null;
  description: string;
  required: boolean;
};

type ApiTable = {
  componentName: string;
  props: PropDoc[];
};

type KeyDoc = {
  keys: string[];
  join?: string;
  action: string;
};

type ComponentDocEntry = {
  apis: ApiTable[];
  keyboard: KeyDoc[];
  accessibility: string[];
  motion: string[];
  responsive: string[];
};

const docsMap = rawDocs as Record<string, ComponentDocEntry>;

/** Renders inline backtick code spans cleanly inside doc bullets */
function InlineText({ text }: { text: string }) {
  const parts = text.split(/(`[^`]+`)/g);
  return (
    <>
      {parts.map((part, i) =>
        part.startsWith("`") && part.endsWith("`") ? (
          <code key={i} className="doc-token doc-token--muted">
            {part.slice(1, -1)}
          </code>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}

export function ComponentDocs({ slug }: { slug: string }) {
  const doc = docsMap[slug];
  if (!doc) return null;

  return (
    <>
      {doc.apis.length > 0 && (
        <section id="api-reference" className="detail-section doc-ref-section">
          <h2 className="doc-h2">API reference</h2>
          {doc.apis.map((api) => (
            <div key={api.componentName} className="doc-api-group">
              <h3 className="doc-h3-code">{api.componentName}</h3>
              <div className="doc-table-wrap">
                <table className="doc-table">
                  <thead>
                    <tr>
                      <th style={{ width: "18%" }}>Prop</th>
                      <th style={{ width: "24%" }}>Type</th>
                      <th style={{ width: "16%" }}>Default</th>
                      <th>Description</th>
                    </tr>
                  </thead>
                  <tbody>
                    {api.props.map((prop) => (
                      <tr key={prop.name}>
                        <td>
                          <code className="doc-token">{prop.name}</code>
                          {prop.required && <span className="doc-req" title="Required">*</span>}
                        </td>
                        <td>
                          <code className="doc-token doc-token--muted">{prop.type}</code>
                        </td>
                        <td>
                          {prop.defaultValue ? (
                            <code className="doc-token doc-token--muted">{prop.defaultValue}</code>
                          ) : (
                            <span className="doc-dash">–</span>
                          )}
                        </td>
                        <td>{prop.description || <span className="doc-dash">–</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </section>
      )}

      {doc.keyboard.length > 0 && (
        <section id="keyboard-interactions" className="detail-section doc-ref-section">
          <h2 className="doc-h2">Keyboard interactions</h2>
          <div className="doc-table-wrap">
            <table className="doc-table doc-table--keys">
              <thead>
                <tr>
                  <th style={{ width: "24%" }}>Key</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {doc.keyboard.map((row, idx) => (
                  <tr key={idx}>
                    <td>
                      <span className="doc-key-combo">
                        {row.keys.map((k, ki) => (
                          <Fragment key={k}>
                            {ki > 0 && <span className="doc-key-join">{row.join ?? "+"}</span>}
                            <kbd className="doc-kbd">{k}</kbd>
                          </Fragment>
                        ))}
                      </span>
                    </td>
                    <td>{row.action}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {doc.accessibility.length > 0 && (
        <section id="accessibility" className="detail-section doc-ref-section">
          <h2 className="doc-h2">Accessibility</h2>
          <ul className="doc-list">
            {doc.accessibility.map((item, idx) => (
              <li key={idx}>
                <InlineText text={item} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {doc.motion.length > 0 && (
        <section id="motion" className="detail-section doc-ref-section">
          <h2 className="doc-h2">Motion</h2>
          <ul className="doc-list">
            {doc.motion.map((item, idx) => (
              <li key={idx}>
                <InlineText text={item} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {doc.responsive.length > 0 && (
        <section id="responsive-behavior" className="detail-section doc-ref-section">
          <h2 className="doc-h2">Responsive behavior</h2>
          <ul className="doc-list">
            {doc.responsive.map((item, idx) => (
              <li key={idx}>
                <InlineText text={item} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
