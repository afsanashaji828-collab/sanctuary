'use client';
import ReactMarkdown from 'react-markdown';

// Raw HTML in model output is skipped, images are dropped, and only http(s)/mailto links survive.
export default function Markdown({ text }: { text: string }) {
  return (
    <div className="msg space-y-3 [&_li]:my-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_strong]:font-semibold [&_ul]:list-disc [&_ul]:pl-5">
      <ReactMarkdown
        skipHtml
        urlTransform={(u) => (/^(https?:|mailto:)/i.test(u) ? u : '')}
        components={{
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="text-sage underline underline-offset-2">
              {children}
            </a>
          ),
          img: () => null,
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}
