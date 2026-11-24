import type { SearchResultItem } from '@/types';

const SERPER_ENDPOINT = 'https://google.serper.dev/search';
const SERPER_TIMEOUT_MS = 5000;

interface SerperOrganicResult {
  title?: string;
  link?: string;
  snippet?: string;
  position?: number;
}

interface SerperApiResponse {
  organic?: SerperOrganicResult[];
}

function extractDisplayLink(rawLink: string): string | undefined {
  try {
    return new URL(rawLink).hostname.replace(/^www\./i, '');
  } catch {
    return undefined;
  }
}

/**
 * Danh sách nguồn tin cậy dự phòng khi Serper.dev tạm thời không khả dụng hoặc hết hạn mức.
 */
function buildFallbackSearchResults(query: string): SearchResultItem[] {
  const encoded = encodeURIComponent(query.trim());
  return [
    {
      title: `Tìm "${query}" trên Báo VnExpress`,
      link: `https://timkiem.vnexpress.net/?q=${encoded}`,
      snippet:
        'Xem các bài viết hướng dẫn, tin tức chính thống và đã được kiểm chứng trên Báo VnExpress.',
      displayLink: 'timkiem.vnexpress.net',
      position: 1,
    },
    {
      title: `Tìm "${query}" trên Báo Tuổi Trẻ`,
      link: `https://tuoitre.vn/tim-kiem.htm?keywords=${encoded}`,
      snippet:
        'Tra cứu thông tin đời sống, sức khỏe và mẹo hữu ích từ nguồn báo chí chính thống Tuổi Trẻ.',
      displayLink: 'tuoitre.vn',
      position: 2,
    },
    {
      title: `Tra cứu "${query}" trên Wikipedia Tiếng Việt`,
      link: `https://vi.wikipedia.org/w/index.php?search=${encoded}`,
      snippet:
        'Bách khoa toàn thư mở với kiến thức phổ thông rõ ràng, không quảng cáo lừa đảo.',
      displayLink: 'vi.wikipedia.org',
      position: 3,
    },
  ];
}

/**
 * Gọi Serper.dev tìm kiếm Google tiếng Việt sạch và ánh xạ sang `SearchResultItem[]`.
 * Tự động lọc bỏ mọi link tải tệp `.apk` / `.exe` trực tiếp và có fallback an toàn nếu Serper lỗi.
 */
export async function searchWithSerper(
  query: string,
  num = 6
): Promise<SearchResultItem[]> {
  const trimmedQuery = query.trim();
  if (!trimmedQuery) {
    return [];
  }

  const apiKey = process.env.SERPER_API_KEY?.trim();
  if (!apiKey) {
    console.warn(
      '[CleanTap] SERPER_API_KEY chưa được cấu hình, sử dụng nguồn tìm kiếm dự phòng.'
    );
    return buildFallbackSearchResults(trimmedQuery);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SERPER_TIMEOUT_MS);

  try {
    const response = await fetch(SERPER_ENDPOINT, {
      method: 'POST',
      signal: controller.signal,
      cache: 'no-store',
      headers: {
        'X-API-KEY': apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        q: trimmedQuery,
        gl: 'vn',
        hl: 'vi',
        num,
      }),
    });

    if (!response.ok) {
      console.warn(
        `[CleanTap] Serper API trả về mã lỗi ${response.status}, dùng fallback an toàn.`
      );
      return buildFallbackSearchResults(trimmedQuery);
    }

    const data = (await response.json()) as SerperApiResponse;
    const organic = Array.isArray(data.organic) ? data.organic : [];

    const mapped: SearchResultItem[] = [];
    for (let i = 0; i < organic.length; i++) {
      const item = organic[i];
      if (!item || typeof item.link !== 'string' || !item.link.trim()) {
        continue;
      }

      const link = item.link.trim();
      // Lọc bỏ mọi kết quả dẫn trực tiếp tới tệp cài đặt .apk / .exe
      if (/\.(apk|exe)(?:[?#]|$)/i.test(link)) {
        continue;
      }

      mapped.push({
        title:
          typeof item.title === 'string' && item.title.trim().length > 0
            ? item.title.trim()
            : link,
        link,
        snippet:
          typeof item.snippet === 'string' && item.snippet.trim().length > 0
            ? item.snippet.trim()
            : 'Nguồn thông tin tìm thấy từ Google Việt Nam.',
        displayLink: extractDisplayLink(link),
        position:
          typeof item.position === 'number' ? item.position : mapped.length + 1,
      });

      if (mapped.length >= num) {
        break;
      }
    }

    return mapped;
  } catch (err) {
    console.warn(
      '[CleanTap] Lỗi khi gọi Serper API, dùng fallback an toàn:',
      err instanceof Error ? err.message : String(err)
    );
    return buildFallbackSearchResults(trimmedQuery);
  } finally {
    clearTimeout(timer);
  }
}
