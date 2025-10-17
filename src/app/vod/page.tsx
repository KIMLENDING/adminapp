'use client';

import React, { useState } from 'react';
import imageCompression from 'browser-image-compression';

const VodPage = () => {
    const [formData, setFormData] = useState({
        title: '',
        play_url: '',
        origin_price: '',
        discount_price: '',
        is_discount: false,
        is_display: true,
    });

    const [files, setFiles] = useState({
        content_pc: null as File | null,
        content_tablet: null as File | null,
        content_mobile: null as File | null,
        thumbnail: null as File | null,
    });

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isCompressing, setIsCompressing] = useState(false);
    const [message, setMessage] = useState({ type: '', text: '' });

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value, type, checked } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : value
        }));
    };

    const handleFileRemove = (fieldName: keyof typeof files) => {
        setFiles(prev => ({
            ...prev,
            [fieldName]: null
        }));

        // 파일 input 초기화
        const inputElement = document.getElementById(fieldName) as HTMLInputElement;
        if (inputElement) {
            inputElement.value = '';
        }

        setMessage({ type: 'info', text: '파일이 제거되었습니다.' });
        setTimeout(() => setMessage({ type: '', text: '' }), 2000);
    };

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, files: fileList } = e.target;
        if (fileList && fileList[0]) {
            const originalFile = fileList[0];

            // JPG/JPEG 파일만 허용
            const allowedTypes = ['image/jpeg', 'image/jpg'];
            const isValidType = allowedTypes.includes(originalFile.type.toLowerCase()) ||
                originalFile.name.toLowerCase().endsWith('.jpg') ||
                originalFile.name.toLowerCase().endsWith('.jpeg');

            if (!isValidType) {
                setMessage({
                    type: 'error',
                    text: 'JPG 형식의 이미지만 업로드 가능합니다.'
                });
                // 파일 입력 필드 초기화
                e.target.value = '';
                return;
            }

            try {
                // 원본 파일 정보 확인
                const originalSizeMB = originalFile.size / 1024 / 1024;
                console.log(`원본 파일:`, {
                    name: originalFile.name,
                    type: originalFile.type,
                    size: originalSizeMB.toFixed(2) + 'MB'
                });

                let processedFile = originalFile;

                // 10MB 이상이면 최소 압축 (서버 제한 대응, 품질 최우선)
                if (originalSizeMB > 10) {
                    setIsCompressing(true);
                    setMessage({
                        type: 'info',
                        text: `이미지 최적화 중... (${originalSizeMB.toFixed(2)}MB → 목표: 8MB)`
                    });

                    // 최소 압축 옵션 (품질 최우선)
                    const options = {
                        maxSizeMB: 8,              // 각 파일 최대 8MB
                        maxWidthOrHeight: 8192,    // 8K 해상도까지 유지
                        useWebWorker: true,
                        quality: 0.98,             // 98% 품질 (거의 무손실)
                        initialQuality: 0.98,
                    };

                    processedFile = await imageCompression(originalFile, options);
                    const compressedSizeMB = processedFile.size / 1024 / 1024;
                    const compressionRatio = ((1 - processedFile.size / originalFile.size) * 100).toFixed(0);

                    console.log(`압축 완료:`, {
                        원본: originalSizeMB.toFixed(2) + 'MB',
                        압축후: compressedSizeMB.toFixed(2) + 'MB',
                        감소율: compressionRatio + '%'
                    });

                    setIsCompressing(false);
                }

                // 파일명에 공백이 있는지 확인
                const hasSpaces = /\s/.test(processedFile.name);
                let finalFile = processedFile;

                // 공백이 있으면 파일명만 변경
                if (hasSpaces) {
                    const newFileName = processedFile.name.replace(/\s+/g, '_');
                    finalFile = new File([processedFile], newFileName, {
                        type: processedFile.type || 'image/jpeg',
                        lastModified: processedFile.lastModified,
                    });
                    console.log(`파일명 변경: ${processedFile.name} → ${newFileName}`);
                }

                console.log(`최종 파일:`, {
                    name: finalFile.name,
                    type: finalFile.type,
                    size: (finalFile.size / 1024 / 1024).toFixed(2) + 'MB',
                    lastModified: new Date(finalFile.lastModified).toISOString()
                });

                setFiles(prev => ({
                    ...prev,
                    [name]: finalFile
                }));

                const wasCompressed = originalSizeMB > 10;
                const finalSizeMB = finalFile.size / 1024 / 1024;
                const statusMsg = wasCompressed
                    ? `최적화됨: ${originalSizeMB.toFixed(2)}MB → ${finalSizeMB.toFixed(2)}MB`
                    : `${finalSizeMB.toFixed(2)}MB`;

                setMessage({
                    type: 'success',
                    text: `파일이 선택되었습니다: ${statusMsg}`
                });
                setTimeout(() => setMessage({ type: '', text: '' }), 3000);

            } catch (error) {
                console.error('이미지 처리 실패:', error);
                setMessage({
                    type: 'error',
                    text: '이미지 처리 중 오류가 발생했습니다: ' + (error as Error).message
                });
                setIsCompressing(false);
            }
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);
        setMessage({ type: 'info', text: '업로드를 준비하고 있습니다...' });

        try {
            // 전체 파일 크기 계산
            let totalSize = 0;
            if (files.content_pc) totalSize += files.content_pc.size;
            if (files.content_tablet) totalSize += files.content_tablet.size;
            if (files.content_mobile) totalSize += files.content_mobile.size;
            if (files.thumbnail) totalSize += files.thumbnail.size;

            const totalSizeMB = totalSize / 1024 / 1024;
            const maxSizeMB = 35; // 서버 제한 (외부 nginx 제한 대응)

            if (totalSizeMB > maxSizeMB) {
                setMessage({
                    type: 'error',
                    text: `전체 파일 크기가 너무 큽니다. (현재: ${totalSizeMB.toFixed(2)}MB, 최대: ${maxSizeMB}MB)\n\n10MB 이상의 이미지는 자동으로 최적화됩니다.`
                });
                setIsSubmitting(false);
                return;
            }

            const submitData = new FormData();
            submitData.append('title', formData.title);
            submitData.append('play_url', formData.play_url);

            if (files.content_pc) submitData.append('content_pc', files.content_pc);
            if (files.content_tablet) submitData.append('content_tablet', files.content_tablet);
            if (files.content_mobile) submitData.append('content_mobile', files.content_mobile);
            if (files.thumbnail) submitData.append('thumbnail', files.thumbnail);

            submitData.append('origin_price', formData.origin_price);
            submitData.append('discount_price', formData.discount_price);
            submitData.append('is_discount', String(formData.is_discount));
            submitData.append('is_display', String(formData.is_display));

            // FormData 내용 확인 (디버깅용)
            console.log('=== FormData 전송 준비 ===');
            console.log('총 파일 크기:', totalSizeMB.toFixed(2) + 'MB');
            for (let [key, value] of submitData.entries()) {
                if (value instanceof File) {
                    console.log(`${key}:`, {
                        name: value.name,
                        size: (value.size / 1024 / 1024).toFixed(2) + 'MB',
                        type: value.type,
                        lastModified: new Date(value.lastModified).toISOString()
                    });
                } else {
                    console.log(`${key}:`, value);
                }
            }

            setMessage({ type: 'info', text: `서버에 업로드 중입니다... (${totalSizeMB.toFixed(2)}MB)` });

            // 타임아웃 설정 (180초)
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 180000);

            const response = await fetch('https://devbackfast.quantus.kr/courses/upload_youtube', {
                method: 'POST',
                body: submitData,
                signal: controller.signal,
                // Content-Type을 명시하지 않음 - 브라우저가 자동으로 multipart/form-data로 설정
            });

            clearTimeout(timeoutId);

            console.log('=== 서버 응답 ===');
            console.log('상태 코드:', response.status);
            console.log('상태 텍스트:', response.statusText);
            console.log('헤더:', Object.fromEntries(response.headers.entries()));

            // 응답 본문 읽기 (에러 메시지 확인용)
            const responseText = await response.text();
            console.log('응답 본문:', responseText);

            if (response.ok) {
                setMessage({ type: 'success', text: '강좌가 성공적으로 생성되었습니다!' });
                // 폼 초기화
                setFormData({
                    title: '',
                    play_url: '',
                    origin_price: '',
                    discount_price: '',
                    is_discount: false,
                    is_display: true,
                });
                setFiles({
                    content_pc: null,
                    content_tablet: null,
                    content_mobile: null,
                    thumbnail: null,
                });
                // 파일 입력 필드 초기화
                const fileInputs = document.querySelectorAll('input[type="file"]');
                fileInputs.forEach((input) => {
                    (input as HTMLInputElement).value = '';
                });
            } else if (response.status === 413) {
                setMessage({
                    type: 'error',
                    text: `파일 크기가 서버 제한을 초과했습니다! (413 Error)\n현재 파일 크기: ${totalSizeMB.toFixed(2)}MB\n\n해결 방법:\n1. 이미지 파일을 더 작은 크기로 줄여주세요\n2. 또는 서버 관리자에게 nginx client_max_body_size 설정을 늘려달라고 요청하세요`
                });
            } else if (response.status === 502) {
                setMessage({
                    type: 'error',
                    text: '서버가 일시적으로 응답하지 않습니다. 잠시 후 다시 시도해주세요. (502 Bad Gateway)'
                });
            } else if (response.status === 504) {
                setMessage({
                    type: 'error',
                    text: '서버 처리 시간이 초과되었습니다. 이미지 크기를 줄이거나 나중에 다시 시도해주세요. (504 Gateway Timeout)'
                });
            } else {
                setMessage({
                    type: 'error',
                    text: `강좌 생성에 실패했습니다. (상태 코드: ${response.status})${responseText ? `\n${responseText}` : ''}`
                });
            }
        } catch (error) {
            console.error('=== 요청 오류 ===', error);
            if ((error as Error).name === 'AbortError') {
                setMessage({
                    type: 'error',
                    text: '요청 시간이 초과되었습니다. 네트워크 상태를 확인하거나 이미지 크기를 줄여주세요.'
                });
            } else if (error instanceof TypeError && error.message.includes('Failed to fetch')) {
                setMessage({
                    type: 'error',
                    text: '네트워크 오류: CORS 문제이거나 서버에 접근할 수 없습니다. 콘솔을 확인하세요.'
                });
            } else {
                setMessage({
                    type: 'error',
                    text: '오류가 발생했습니다: ' + (error as Error).message + '\n콘솔에서 자세한 내용을 확인하세요.'
                });
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl mx-auto">
                <div className="bg-white rounded-lg shadow-lg p-8">
                    <h1 className="text-3xl font-bold text-gray-900 mb-8">강좌 생성</h1>

                    {message.text && (
                        <div className={`mb-6 p-4 rounded-lg whitespace-pre-line ${message.type === 'success'
                            ? 'bg-green-50 text-green-800'
                            : message.type === 'info'
                                ? 'bg-blue-50 text-blue-800'
                                : 'bg-red-50 text-red-800'
                            }`}>
                            {message.text}
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-6 text-black">
                        {/* 제목 */}
                        <div>
                            <label htmlFor="title" className="block text-sm font-medium text-gray-700 mb-2">
                                강좌 제목 *
                            </label>
                            <input
                                type="text"
                                id="title"
                                name="title"
                                value={formData.title}
                                onChange={handleInputChange}
                                required
                                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                                placeholder="강좌 제목을 입력하세요"
                            />
                        </div>

                        {/* URL */}
                        <div>
                            <label htmlFor="play_url" className="block text-sm font-medium text-gray-700 mb-2">
                                강좌 URL *
                            </label>
                            <input
                                type="url"
                                id="play_url"
                                name="play_url"
                                value={formData.play_url}
                                onChange={handleInputChange}
                                required
                                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                                placeholder="https://example.com/course"
                            />
                        </div>

                        {/* 총 파일 크기 표시 */}
                        {(files.content_pc || files.content_tablet || files.content_mobile || files.thumbnail) && (
                            <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                                <p className="text-sm font-medium text-blue-800">
                                    총 파일 크기: {
                                        (
                                            ((files.content_pc?.size || 0) +
                                                (files.content_tablet?.size || 0) +
                                                (files.content_mobile?.size || 0) +
                                                (files.thumbnail?.size || 0)) / 1024 / 1024
                                        ).toFixed(2)
                                    }MB / 35.00MB
                                </p>
                                <p className="text-xs text-blue-600 mt-1">
                                    💡 10MB 이상의 이미지는 자동으로 최적화됩니다 (품질 98% 유지, 거의 무손실)
                                </p>
                            </div>
                        )}

                        {/* 이미지 파일들 */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label htmlFor="content_pc" className="block text-sm font-medium text-gray-700 mb-2">
                                    PC 이미지 <span className="text-xs text-gray-500">(JPG만 가능)</span>
                                </label>
                                <input
                                    type="file"
                                    id="content_pc"
                                    name="content_pc"
                                    onChange={handleFileChange}
                                    accept="image/jpeg,.jpg,.jpeg"
                                    disabled={isSubmitting || isCompressing}
                                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 disabled:opacity-50 disabled:cursor-not-allowed"
                                />
                                {files.content_pc && (
                                    <div className="mt-2 flex items-center justify-between bg-gray-50 p-2 rounded">
                                        <p className="text-sm text-gray-600">
                                            {files.content_pc.name} ({(files.content_pc.size / 1024 / 1024).toFixed(2)}MB)
                                        </p>
                                        <button
                                            type="button"
                                            onClick={() => handleFileRemove('content_pc')}
                                            className="ml-2 text-red-600 hover:text-red-800 font-bold"
                                            title="파일 제거"
                                        >
                                            ✕
                                        </button>
                                    </div>
                                )}
                            </div>

                            <div>
                                <label htmlFor="content_tablet" className="block text-sm font-medium text-gray-700 mb-2">
                                    태블릿 이미지 <span className="text-xs text-gray-500">(JPG만 가능)</span>
                                </label>
                                <input
                                    type="file"
                                    id="content_tablet"
                                    name="content_tablet"
                                    onChange={handleFileChange}
                                    accept="image/jpeg,.jpg,.jpeg"
                                    disabled={isSubmitting || isCompressing}
                                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 disabled:opacity-50 disabled:cursor-not-allowed"
                                />
                                {files.content_tablet && (
                                    <div className="mt-2 flex items-center justify-between bg-gray-50 p-2 rounded">
                                        <p className="text-sm text-gray-600">
                                            {files.content_tablet.name} ({(files.content_tablet.size / 1024 / 1024).toFixed(2)}MB)
                                        </p>
                                        <button
                                            type="button"
                                            onClick={() => handleFileRemove('content_tablet')}
                                            className="ml-2 text-red-600 hover:text-red-800 font-bold"
                                            title="파일 제거"
                                        >
                                            ✕
                                        </button>
                                    </div>
                                )}
                            </div>

                            <div>
                                <label htmlFor="content_mobile" className="block text-sm font-medium text-gray-700 mb-2">
                                    모바일 이미지 <span className="text-xs text-gray-500">(JPG만 가능)</span>
                                </label>
                                <input
                                    type="file"
                                    id="content_mobile"
                                    name="content_mobile"
                                    onChange={handleFileChange}
                                    accept="image/jpeg,.jpg,.jpeg"
                                    disabled={isSubmitting || isCompressing}
                                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 disabled:opacity-50 disabled:cursor-not-allowed"
                                />
                                {files.content_mobile && (
                                    <div className="mt-2 flex items-center justify-between bg-gray-50 p-2 rounded">
                                        <p className="text-sm text-gray-600">
                                            {files.content_mobile.name} ({(files.content_mobile.size / 1024 / 1024).toFixed(2)}MB)
                                        </p>
                                        <button
                                            type="button"
                                            onClick={() => handleFileRemove('content_mobile')}
                                            className="ml-2 text-red-600 hover:text-red-800 font-bold"
                                            title="파일 제거"
                                        >
                                            ✕
                                        </button>
                                    </div>
                                )}
                            </div>

                            <div>
                                <label htmlFor="thumbnail" className="block text-sm font-medium text-gray-700 mb-2">
                                    썸네일 이미지 <span className="text-xs text-gray-500">(JPG만 가능)</span>
                                </label>
                                <input
                                    type="file"
                                    id="thumbnail"
                                    name="thumbnail"
                                    onChange={handleFileChange}
                                    accept="image/jpeg,.jpg,.jpeg"
                                    disabled={isSubmitting || isCompressing}
                                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 disabled:opacity-50 disabled:cursor-not-allowed"
                                />
                                {files.thumbnail && (
                                    <div className="mt-2 flex items-center justify-between bg-gray-50 p-2 rounded">
                                        <p className="text-sm text-gray-600">
                                            {files.thumbnail.name} ({(files.thumbnail.size / 1024 / 1024).toFixed(2)}MB)
                                        </p>
                                        <button
                                            type="button"
                                            onClick={() => handleFileRemove('thumbnail')}
                                            className="ml-2 text-red-600 hover:text-red-800 font-bold"
                                            title="파일 제거"
                                        >
                                            ✕
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* 가격 정보 */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label htmlFor="origin_price" className="block text-sm font-medium text-gray-700 mb-2">
                                    원가 *
                                </label>
                                <input
                                    type="number"
                                    id="origin_price"
                                    name="origin_price"
                                    value={formData.origin_price}
                                    onChange={handleInputChange}
                                    required
                                    min="0"
                                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                                    placeholder="100000"
                                />
                            </div>

                            <div>
                                <label htmlFor="discount_price" className="block text-sm font-medium text-gray-700 mb-2">
                                    할인가 *
                                </label>
                                <input
                                    type="number"
                                    id="discount_price"
                                    name="discount_price"
                                    value={formData.discount_price}
                                    onChange={handleInputChange}
                                    required
                                    min="0"
                                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                                    placeholder="80000"
                                />
                            </div>
                        </div>

                        {/* 체크박스 */}
                        <div className="space-y-4">
                            <div className="flex items-center">
                                <input
                                    type="checkbox"
                                    id="is_discount"
                                    name="is_discount"
                                    checked={formData.is_discount}
                                    onChange={handleInputChange}
                                    className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                                />
                                <label htmlFor="is_discount" className="ml-2 text-sm font-medium text-gray-700">
                                    할인 적용
                                </label>
                            </div>

                            <div className="flex items-center">
                                <input
                                    type="checkbox"
                                    id="is_display"
                                    name="is_display"
                                    checked={formData.is_display}
                                    onChange={handleInputChange}
                                    className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                                />
                                <label htmlFor="is_display" className="ml-2 text-sm font-medium text-gray-700">
                                    화면에 표시
                                </label>
                            </div>
                        </div>

                        {/* 제출 버튼 */}
                        <div className="pt-6">
                            <button
                                type="submit"
                                disabled={isSubmitting || isCompressing}
                                className={`w-full py-3 px-6 rounded-lg font-semibold text-white transition-all ${isSubmitting || isCompressing
                                    ? 'bg-gray-400 cursor-not-allowed'
                                    : 'bg-blue-600 hover:bg-blue-700 active:bg-blue-800'
                                    }`}
                            >
                                {isSubmitting ? '생성 중...' : isCompressing ? '이미지 압축 중...' : '강좌 생성'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default VodPage;
