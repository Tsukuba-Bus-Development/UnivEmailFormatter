import {
  useQuery,
  useMutation,
  useQueryClient,
  type UseQueryResult,
  type UseMutationResult,
  type QueryKey,
} from '@tanstack/react-query';
import { supabase } from '../lib/supabase';

type HttpMethod = 'GET' | 'POST' | 'DELETE';

interface ApiRequestOptions<TBody> {
  method: HttpMethod;
  body?: TBody;
}

/**
 * バックエンドAPIへのリクエストを送信するコア関数
 * Supabaseのセッションから取得したJWTをAuthorizationヘッダーに付与します。
 */
const apiRequest = async <TData, TBody>(
  url: string,
  options: ApiRequestOptions<TBody>
): Promise<TData> => {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  const headers: HeadersInit = {
    'Content-Type': 'application/json',
  };

  if (session?.access_token) {
    headers['Authorization'] = `Bearer ${session.access_token}`;
  }

  const config: RequestInit = {
    method: options.method,
    headers,
  };

  if (options.body) {
    config.body = JSON.stringify(options.body);
  }

  const response = await fetch(
    `${import.meta.env.VITE_API_BASE_URL}${url}`,
    config
  );

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Network response was not ok: ${errorBody}`);
  }

  return response.json();
};

// ミューテーション成功時に特定のクエリを無効化するためのオプション
interface MutationOptions {
  invalidateKeys?: QueryKey[];
}

/**
 * GET, POST, DELETEリクエストを扱うためのカスタムフック
 */
export const useOriginalQuery = () => {
  const queryClient = useQueryClient();

  /**
   * GETリクエストを実行します (useQueryのラッパー)
   * @param queryKey キャッシュキー
   * @param url APIエンドポイント
   */
  const useGet = <TData>(
    queryKey: QueryKey,
    url: string
  ): UseQueryResult<TData, Error> => {
    return useQuery({
      queryKey,
      queryFn: () => apiRequest<TData, never>(url, { method: 'GET' }),
    });
  };

  /**
   * POSTリクエストを実行します (useMutationのラッパー)
   * @param url APIエンドポイント
   * @param options { invalidateKeys?: QueryKey[] } ミューテーション成功時に無効化するキャッシュキー
   */
  const usePost = <TData, TBody>(
    url: string,
    options: MutationOptions = {}
  ): UseMutationResult<TData, Error, TBody> => {
    return useMutation({
      mutationFn: (body: TBody) =>
        apiRequest<TData, TBody>(url, { method: 'POST', body }),
      onSuccess: () => {
        if (options.invalidateKeys) {
          queryClient.invalidateQueries({ queryKey: options.invalidateKeys });
        }
      },
    });
  };

  /**
   * DELETEリクエストを実行します (useMutationのラッパー)
   * @param url APIエンドポイント
   * @param options { invalidateKeys?: QueryKey[] } ミューテーション成功時に無効化するキャッシュキー
   */
  const useDelete = <TData, TBody extends { id: number | string }>(
    url: string,
    options: MutationOptions = {}
  ): UseMutationResult<TData, Error, TBody> => {
    return useMutation({
      mutationFn: (body: TBody) =>
        apiRequest<TData, undefined>(`${url}/${body.id}`, { method: 'DELETE' }),
      onSuccess: () => {
        if (options.invalidateKeys) {
          queryClient.invalidateQueries({ queryKey: options.invalidateKeys });
        }
      },
    });
  };

  return { get: useGet, post: usePost, del: useDelete };
};
