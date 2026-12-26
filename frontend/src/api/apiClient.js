export const API_BASE_URL = '/api';

export const NETWORK_ERROR_MESSAGE =
  'Không thể kết nối đến máy chủ. Vui lòng kiểm tra mạng và thử lại.';
export const INVALID_RESPONSE_MESSAGE = 'Phản hồi từ máy chủ không hợp lệ. Vui lòng thử lại sau.';
export const SERVICE_UNAVAILABLE_MESSAGE =
  'Hệ thống tạm thời không phản hồi. Vui lòng thử lại sau.';

const MUTATION_METHODS = new Set(['POST', 'PUT', 'DELETE', 'PATCH']);

export class ApiError extends Error {
  constructor({ status, code, message, errors = [] }) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.errors = Array.isArray(errors) ? errors : [];
  }
}

let defaultAuthHandlers = {
  getAccessToken: null,
  refreshAccessToken: null,
  onUnauthorized: null,
  onAuthorizedResponse: null,
};

let defaultForbiddenMutationHandler = null;

export function setAccessTokenProvider(provider) {
  defaultAuthHandlers = {
    ...defaultAuthHandlers,
    getAccessToken: provider,
  };
}

export function configureApiAuth({
  getAccessToken = null,
  refreshAccessToken = null,
  onUnauthorized = null,
  onAuthorizedResponse = null,
} = {}) {
  defaultAuthHandlers = {
    getAccessToken,
    refreshAccessToken,
    onUnauthorized,
    onAuthorizedResponse,
  };
}

export function resetApiAuth() {
  defaultAuthHandlers = {
    getAccessToken: null,
    refreshAccessToken: null,
    onUnauthorized: null,
    onAuthorizedResponse: null,
  };
}

export function setForbiddenMutationHandler(handler) {
  defaultForbiddenMutationHandler = handler;
}

export function parseContentDispositionFilename(headerValue) {
  if (typeof headerValue !== 'string' || !headerValue) {
    return null;
  }

  const extendedMatch = headerValue.match(/filename\*\s*=\s*(?:[^']*'[^']*')?([^;\s]+)/i);
  if (extendedMatch?.[1]) {
    const rawValue = extendedMatch[1].replace(/^"(.*)"$/, '$1');
    try {
      const decoded = decodeURIComponent(rawValue).trim();
      if (decoded) {
        return decoded;
      }
    } catch {
      // Nếu chuỗi mã hóa phần trăm lỗi, thử đọc tiếp filename thường.
    }
  }

  const quotedMatch = headerValue.match(/filename\s*=\s*"((?:\\.|[^"])*)"/i);
  if (quotedMatch?.[1]) {
    const unescaped = quotedMatch[1].replace(/\\(.)/g, '$1').trim();
    if (unescaped) {
      return unescaped;
    }
  }

  const plainMatch = headerValue.match(/filename\s*=\s*([^;\s]+)/i);
  if (plainMatch?.[1]) {
    const plain = plainMatch[1].trim();
    if (plain) {
      return plain;
    }
  }

  return null;
}

export function saveBlobAsFile(blob, filename) {
  if (
    typeof document === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    return;
  }

  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  try {
    link.click();
  } finally {
    document.body.removeChild(link);
    if (typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(objectUrl);
    }
  }
}

function buildUrl(baseUrl, path) {
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${normalizedBase}${normalizedPath}`;
}

function isMutationMethod(method) {
  return MUTATION_METHODS.has(String(method || 'GET').toUpperCase());
}

function getDefaultHttpErrorMessage(status) {
  if (status === 401) {
    return 'Phiên đăng nhập đã hết hạn hoặc bạn chưa đăng nhập.';
  }
  if (status === 403) {
    return 'Bạn không có quyền thực hiện thao tác này.';
  }
  if (status === 404) {
    return 'Không tìm thấy dữ liệu yêu cầu.';
  }
  if (status === 502 || status === 503 || status === 504) {
    return SERVICE_UNAVAILABLE_MESSAGE;
  }
  return 'Đã xảy ra lỗi khi xử lý yêu cầu. Vui lòng thử lại.';
}

function getNonJsonErrorMessage(status) {
  if (status === 502 || status === 503 || status === 504) {
    return SERVICE_UNAVAILABLE_MESSAGE;
  }
  return INVALID_RESPONSE_MESSAGE;
}

function parseJsonText(text) {
  if (!text) {
    return { isJson: false, data: null };
  }
  try {
    return { isJson: true, data: JSON.parse(text) };
  } catch {
    return { isJson: false, data: null };
  }
}

function buildErrorFromResponse(status, responseText) {
  const { isJson, data } = parseJsonText(responseText);
  if (isJson && data && typeof data === 'object') {
    return new ApiError({
      status: typeof data.status === 'number' ? data.status : status,
      code: data.code || 'UNKNOWN_ERROR',
      message: data.message || getDefaultHttpErrorMessage(status),
      errors: Array.isArray(data.errors) ? data.errors : [],
    });
  }
  return new ApiError({
    status,
    code: 'INVALID_RESPONSE',
    message: getNonJsonErrorMessage(status),
    errors: [],
  });
}

function toNetworkError(error) {
  if (error?.name === 'AbortError') {
    return error;
  }
  return new ApiError({
    status: 0,
    code: 'NETWORK_ERROR',
    message: NETWORK_ERROR_MESSAGE,
    errors: [],
  });
}

export function createApiClient({
  baseUrl = API_BASE_URL,
  getAccessToken = () => defaultAuthHandlers.getAccessToken?.(),
  refreshAccessToken = (failedToken) => defaultAuthHandlers.refreshAccessToken?.(failedToken),
  onUnauthorized = () => defaultAuthHandlers.onUnauthorized?.(),
  onAuthorizedResponse = () => defaultAuthHandlers.onAuthorizedResponse?.(),
  onForbiddenMutation = (apiError) => defaultForbiddenMutationHandler?.(apiError),
  fetchImpl = (...args) => globalThis.fetch(...args),
} = {}) {
  async function executeRequest(
    path,
    {
      method,
      body,
      customHeaders,
      signal,
      accessToken,
      responseType = 'json',
      fallbackFilename = 'download',
    },
  ) {
    const headers = new Headers(customHeaders);

    if (!headers.has('Accept')) {
      headers.set('Accept', responseType === 'blob' ? '*/*' : 'application/json');
    }

    if (accessToken) {
      headers.set('Authorization', `Bearer ${accessToken}`);
    }

    let requestBody;
    if (body !== undefined && body !== null) {
      if (body instanceof FormData || typeof body === 'string') {
        requestBody = body;
      } else {
        if (!headers.has('Content-Type')) {
          headers.set('Content-Type', 'application/json');
        }
        requestBody = JSON.stringify(body);
      }
    }

    let response;
    try {
      response = await fetchImpl(buildUrl(baseUrl, path), {
        method,
        headers,
        body: requestBody,
        signal,
      });
    } catch (error) {
      throw toNetworkError(error);
    }

    if (response.status === 204 && responseType !== 'blob') {
      return { ok: true, data: undefined };
    }

    if (!response.ok) {
      let errorText;
      try {
        errorText = await response.text();
      } catch (error) {
        throw toNetworkError(error);
      }
      return { ok: false, error: buildErrorFromResponse(response.status, errorText) };
    }

    if (responseType === 'blob') {
      let blob;
      try {
        blob = await response.blob();
      } catch (error) {
        throw toNetworkError(error);
      }
      const disposition = response.headers?.get?.('content-disposition') || '';
      const filename = parseContentDispositionFilename(disposition) || fallbackFilename;
      return { ok: true, data: { blob, filename } };
    }

    let responseText;
    try {
      responseText = await response.text();
    } catch (error) {
      throw toNetworkError(error);
    }

    if (!responseText) {
      return { ok: true, data: undefined };
    }

    const { isJson, data } = parseJsonText(responseText);
    if (!isJson) {
      return {
        ok: false,
        error: new ApiError({
          status: response.status,
          code: 'INVALID_RESPONSE',
          message: INVALID_RESPONSE_MESSAGE,
          errors: [],
        }),
      };
    }

    return { ok: true, data };
  }

  async function request(path, options = {}) {
    const {
      method = 'GET',
      body,
      headers: customHeaders,
      signal,
      responseType = 'json',
      fallbackFilename = 'download',
    } = options;

    let accessToken = null;
    if (getAccessToken) {
      try {
        accessToken = await getAccessToken();
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        throw new ApiError({
          status: 401,
          code: 'UNAUTHENTICATED',
          message: getDefaultHttpErrorMessage(401),
          errors: [],
        });
      }
    }

    const firstAttempt = await executeRequest(path, {
      method,
      body,
      customHeaders,
      signal,
      accessToken,
      responseType,
      fallbackFilename,
    });

    if (firstAttempt.ok) {
      if (accessToken) {
        onAuthorizedResponse?.();
      }
      return firstAttempt.data;
    }

    const firstError = firstAttempt.error;

    if (firstError.status === 401 && accessToken) {
      let refreshedToken = null;
      try {
        refreshedToken = refreshAccessToken ? await refreshAccessToken(accessToken) : null;
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        onUnauthorized?.();
        throw firstError;
      }

      if (!refreshedToken) {
        onUnauthorized?.();
        throw firstError;
      }

      const retryAttempt = await executeRequest(path, {
        method,
        body,
        customHeaders,
        signal,
        accessToken: refreshedToken,
        responseType,
        fallbackFilename,
      });

      if (retryAttempt.ok) {
        onAuthorizedResponse?.();
        return retryAttempt.data;
      }

      if (retryAttempt.error.status === 401) {
        onUnauthorized?.();
      } else if (retryAttempt.error.status === 403 && isMutationMethod(method)) {
        onForbiddenMutation?.(retryAttempt.error);
      }
      throw retryAttempt.error;
    }

    if (firstError.status === 403 && isMutationMethod(method)) {
      onForbiddenMutation?.(firstError);
    }

    throw firstError;
  }

  async function download(path, options = {}) {
    const {
      fallbackFilename = 'download',
      autoSave = true,
      method = 'GET',
      ...restOptions
    } = options;

    const result = await request(path, {
      ...restOptions,
      method,
      responseType: 'blob',
      fallbackFilename,
    });

    if (autoSave) {
      saveBlobAsFile(result.blob, result.filename);
    }
    return result;
  }

  return {
    request,
    download,
    get: (path, options) => request(path, { ...options, method: 'GET' }),
    post: (path, body, options) => request(path, { ...options, method: 'POST', body }),
    put: (path, body, options) => request(path, { ...options, method: 'PUT', body }),
    del: (path, options) => request(path, { ...options, method: 'DELETE' }),
  };
}

export const apiClient = createApiClient();
