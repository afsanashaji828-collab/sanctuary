'use client';
import ReactMarkdown from 'react-markdown';

// Raw HTML in model output is skipped, images are dropped, and only http(s)/mailto links survive.
export default function Markdown({ text }: { text: string }) {
  return (
    <div className="space-y-3 leading-relaxed [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5 [&_li]:my-1 [&_strong]:font-semibold">
      <ReactMarkdown
        skipHtml
        urlTransform={(u) => (/^(https?:|mailto:)/i.test(u) ? u : '')}
        components={{
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="text-tide underline underline-offset-2">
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
